// tools.js — the route-changing tools. Each one rewrites what routes
// exist: flares light and mark a branch, pebbles teleport, keys open
// locked doors, and cracked walls can be bought open with wick.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  // Plant a flare at the player's cell: lights the area, inks the ledger,
  // and marks the branch so the player can tell routes apart.
  LL.plantFlare = function (state) {
    if (state.inventory.flares <= 0) {
      LL.setToast(state, 'No flares left — the dark keeps its secrets.');
      return false;
    }
    for (var i = 0; i < state.flares.length; i++) {
      if (state.flares[i].gx === state.player.gx && state.flares[i].gy === state.player.gy) {
        LL.setToast(state, 'A flare already burns here.');
        return false;
      }
    }
    state.inventory.flares--;
    state.stats.flaresUsed++;
    var f = {
      gx: state.player.gx, gy: state.player.gy,
      px: state.player.px, py: state.player.py
    };
    state.flares.push(f);
    // The flare's glow reveals the cells around it on the ledger.
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        var gx = f.gx + dx, gy = f.gy + dy;
        if (LL.isWalkable(state.maze, gx, gy)) LL.ledgerVisit(state, gx, gy);
      }
    }
    LL.feedback(state, 'small', state.player.px, state.player.py,
      { particleColor: C.palette.amber, flashColor: C.palette.amber, particles: 6 });
    LL.setToast(state, 'Flare planted — this branch is marked in the ledger.');
    LL.audioBlip('flare');
    LL.burst(state, state.player.px, state.player.py, C.palette.amber, 14);
    return true;
  };

  // Teleport pebble: first press plants the anchor, second press jumps
  // back to it (costs wick). The anchor glows so both routes stay visible.
  LL.usePebble = function (state) {
    if (state.inventory.pebbles <= 0 && !state.pebbleAnchor) {
      LL.setToast(state, 'No teleport pebbles left.');
      return false;
    }
    if (!state.pebbleAnchor) {
      state.inventory.pebbles--;
      state.pebbleAnchor = { gx: state.player.gx, gy: state.player.gy };
      LL.feedback(state, 'small', state.player.px, state.player.py,
        { particleColor: C.palette.cyan, particles: 6 });
      LL.setToast(state, 'Pebble anchored here — press Q again to jump back.');
      LL.audioBlip('pebble');
      return true;
    }
    if (state.fuel < C.fuelTeleportCost) {
      LL.setToast(state, 'Not enough wick to teleport (needs 10).');
      return false;
    }
    state.fuel -= C.fuelTeleportCost;
    state.stats.teleports++;
    state.player.gx = state.pebbleAnchor.gx;
    state.player.gy = state.pebbleAnchor.gy;
    state.player.px = (state.pebbleAnchor.gx + 0.5) * C.tile;
    state.player.py = (state.pebbleAnchor.gy + 0.5) * C.tile;
    state.player.fromX = state.player.px; state.player.fromY = state.player.py;
    state.player.moveT = 1;
    state.pebbleAnchor = null;
    LL.ledgerVisit(state, state.player.gx, state.player.gy);
    LL.feedback(state, 'medium', state.player.px, state.player.py,
      { pop: '−10', popColor: C.palette.cyan, particleColor: C.palette.cyan,
        flashColor: C.palette.cyan, particles: 8 });
    LL.setToast(state, 'Teleported back to the pebble — 10 wick spent.');
    LL.audioBlip('teleport');
    LL.burst(state, state.player.px, state.player.py, C.palette.cyan, 18);
    return true;
  };

  // Try to open the locked door beside the player (needs a key).
  LL.tryOpenDoor = function (state) {
    var m = state.maze;
    if (!m.door || m.door.open) return false;
    var d = Math.abs(state.player.gx - m.door.wallX) + Math.abs(state.player.gy - m.door.wallY);
    if (d > 1) return false;
    if (state.inventory.keys <= 0) {
      LL.setToast(state, 'Locked — the brass key is hidden in a side branch.');
      return false;
    }
    state.inventory.keys--;
    m.door.open = true;
    m.grid[m.door.wallY][m.door.wallX] = '.';
    LL.feedback(state, 'medium',
      (m.door.wallX + 0.5) * C.tile, (m.door.wallY + 0.5) * C.tile,
      { pop: 'OPEN', popColor: C.palette.gold, particleColor: C.palette.gold,
        flashColor: C.palette.gold, particles: 14 });
    LL.setToast(state, 'The locked door swings open.');
    LL.audioBlip('door');
    return true;
  };

  // Break a cracked shortcut wall beside the player, for wick.
  LL.tryBreakShortcut = function (state) {
    var m = state.maze;
    if (!m.shortcut || m.shortcut.broken) return false;
    var d = Math.abs(state.player.gx - m.shortcut.x) + Math.abs(state.player.gy - m.shortcut.y);
    if (d > 1) return false;
    if (state.fuel < C.fuelShortcutCost) {
      LL.setToast(state, 'Breaking through costs 15 wick — you have too little.');
      return false;
    }
    state.fuel -= C.fuelShortcutCost;
    state.stats.shortcuts++;
    m.shortcut.broken = true;
    m.grid[m.shortcut.y][m.shortcut.x] = '.';
    LL.feedback(state, 'medium',
      (m.shortcut.x + 0.5) * C.tile, (m.shortcut.y + 0.5) * C.tile,
      { pop: '−15', popColor: C.palette.gold, particleColor: C.palette.gold,
        flashColor: C.palette.gold, particles: 12, trauma: 0.5 });
    LL.setToast(state, 'Cracked wall broken — a shortcut opens! (−15 wick)');
    LL.audioBlip('break');
    LL.burst(state, (m.shortcut.x + 0.5) * C.tile, (m.shortcut.y + 0.5) * C.tile, C.palette.gold, 22);
    return true;
  };

  // Interact (E / Space): context action — door, then shortcut.
  LL.interact = function (state) {
    if (LL.tryOpenDoor(state)) return;
    if (LL.tryBreakShortcut(state)) return;
    LL.setToast(state, 'Nothing to use here. The ledger remembers, though.');
  };

  LL.setToast = function (state, text) {
    state.toast = text;
    state.toastT = 3; // seconds
  };
})();
