// main.js — bootstrap, the game loop, and the deterministic ?shot=
// staging used for the entry's screenshots. Every shot is one function;
// each builds a fixed state from a fixed seed, so the same URL always
// renders the same frame.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var state = LL.newState();
  LL.attachInput(state);

  // ---- deterministic shot staging ------------------------------------
  // Walk the player along a fixed route (solution path + a few branches)
  // without animation: instant steps, so visited cells are exact.
  function walkRoute(st, steps) {
    var path = LL.bfsPath(st.maze.grid, st.maze.cols, st.maze.rows, 0, 0,
      st.maze.exit.cellX, st.maze.exit.cellY);
    var at = 0;
    for (var i = 0; i < steps && at < path.length - 1; i++) {
      at++;
      var cell = path[at];
      st.player.gx = 2 * cell.x + 1;
      st.player.gy = 2 * cell.y + 1;
      st.player.px = (st.player.gx + 0.5) * C.tile;
      st.player.py = (st.player.gy + 0.5) * C.tile;
      st.player.fromX = st.player.px; st.player.fromY = st.player.py;
      st.player.moveT = 1;
      st.stats.steps++;
      LL.ledgerVisit(st, st.player.gx, st.player.gy);
    }
    return path;
  }

  // Mark a share of the floor as explored: the solution path up to the
  // player plus a couple of side branches, so the ledger looks ~60% full.
  function fillLedger(st, fraction) {
    var m = st.maze;
    var floor = [];
    for (var y = 0; y < m.H; y++) {
      for (var x = 0; x < m.W; x++) {
        if (m.grid[y][x] !== '#') floor.push([x, y]);
      }
    }
    var rng = LL.mulberry32(st.params.seed + 55);
    var target = Math.floor(floor.length * fraction);
    // First the solution path (it is the spine of the ledger).
    var path = LL.bfsPath(m.grid, m.cols, m.rows, 0, 0, m.exit.cellX, m.exit.cellY);
    for (var i = 0; i < path.length; i++) {
      LL.ledgerVisit(st, 2 * path[i].x + 1, 2 * path[i].y + 1);
      // The wall cells between path cells are floor too.
      if (i > 0) {
        LL.ledgerVisit(st, path[i - 1].x + path[i].x + 1, path[i - 1].y + path[i].y + 1);
      }
    }
    // Then random floor cells until the target coverage is reached.
    var guard = 0;
    while (st.visited.size < target && guard++ < 5000) {
      var pick = floor[Math.floor(rng() * floor.length)];
      LL.ledgerVisit(st, pick[0], pick[1]);
    }
  }

  // Place the camera so the player and the exit are both in frame, with
  // margins: the exit never sits on the bottom edge, the player never
  // hides under the toast.
  function framePlayerAndExit(st) {
    var px = st.player.px, py = st.player.py;
    var ex = (st.maze.exit.x + 0.5) * C.tile, ey = (st.maze.exit.y + 0.5) * C.tile;
    var mw = st.maze.W * C.tile, mh = st.maze.H * C.tile;
    var maxX = Math.max(0, mw - C.canvasWidth);
    var maxY = Math.max(0, mh - (C.canvasHeight - C.hudHeight));
    var cx = (px + ex) / 2 - C.canvasWidth / 2;
    var cy = (py + ey) / 2 - (C.hudHeight + C.canvasHeight) / 2;
    st.cam.x = Math.max(0, Math.min(maxX, cx));
    st.cam.y = Math.max(0, Math.min(maxY, cy));
    // Margins: the player stays clear of the toast band, and then the
    // exit is pulled fully into frame — the exit wins when the two
    // constraints conflict, because the cover must show the gate.
    if (py - st.cam.y < 170) st.cam.y = Math.max(0, py - 170);
    if (ey - st.cam.y > 620) st.cam.y = Math.min(maxY, ey - 620);
    if (px - st.cam.x < 60) st.cam.x = Math.max(0, px - 60);
    if (ex - st.cam.x > C.canvasWidth - 60) st.cam.x = Math.min(maxX, ex - (C.canvasWidth - 60));
  }

  // Shot 1 — cover: mid-run on maze 3, lantern lit, ledger ~60% full,
  // full HUD, the cyan exit gate visible in the distance.
  function shotCover() {
    LL.startMaze(state, 3);
    walkRoute(state, 22); // deep enough that player and exit share a frame
    state.elapsedMs = 83000; state.stats.steps = 142;
    state.fuel = 64;
    fillLedger(state, 0.6);
    state.exitSeen = true;
    state.toast = ''; state.toastT = 0; // nothing covering the player
    framePlayerAndExit(state);
    state.mode = 'play';
    state.timeMs = 1200;
  }

  // Shot 2 — a tool changes the route: a flare burns on one branch of a
  // fork while the pebble anchor glows on the other; both routes visible.
  function shotTools() {
    LL.startMaze(state, 3);
    walkRoute(state, 10);
    state.elapsedMs = 61000; state.stats.steps = 96;
    state.fuel = 71;
    fillLedger(state, 0.45);
    // Flare on the player's branch, pebble anchor on the fork behind.
    LL.plantFlare(state);
    var path = LL.bfsPath(state.maze.grid, state.maze.cols, state.maze.rows, 0, 0,
      state.maze.exit.cellX, state.maze.exit.cellY);
    var back = path[Math.max(0, 6)];
    state.pebbleAnchor = { gx: 2 * back.x + 1, gy: 2 * back.y + 1 };
    state.inventory.pebbles = 1;
    state.exitSeen = true;
    state.toast = 'Flare planted — this branch is marked. Pebble anchors the other way.';
    state.toastT = 99;
    framePlayerAndExit(state);
    state.mode = 'play';
    state.timeMs = 2400;
  }

  // Shot 3 — the cost of a wrong turn: dead end, wick nearly gone (red),
  // ledger showing the recorded dead corridor.
  function shotDeadEnd() {
    LL.startMaze(state, 2);
    state.elapsedMs = 47000; state.stats.steps = 88;
    state.fuel = 9;
    state.stats.deadEnds = 3;
    // Walk to a real dead end near the middle of the maze, so the camera
    // can centre on it and the player is never under the toast.
    var m = state.maze, found = null, bestD = 1e9;
    var ccx = m.W / 2, ccy = m.H / 2;
    for (var y = 1; y < m.H - 1; y++) {
      for (var x = 1; x < m.W - 1; x++) {
        if (!LL.isDeadEnd(m, x, y)) continue;
        var dStart = (x - 1) * (x - 1) + (y - 1) * (y - 1);
        if (dStart < 64) continue;
        var dCentre = (x - ccx) * (x - ccx) + (y - ccy) * (y - ccy);
        if (dCentre < bestD) { bestD = dCentre; found = { x: x, y: y }; }
      }
    }
    if (found) {
      state.player.gx = found.x; state.player.gy = found.y;
      state.player.px = (found.x + 0.5) * C.tile;
      state.player.py = (found.y + 0.5) * C.tile;
      state.player.fromX = state.player.px; state.player.fromY = state.player.py;
      state.player.moveT = 1;
      state.deadEndCells.add(found.x + ',' + found.y);
      state.inDeadEnd = true;
      state.deadEndFlash = 1;
    }
    fillLedger(state, 0.5);
    LL.ledgerVisit(state, state.player.gx, state.player.gy);
    state.toast = 'DEAD END — the wick pays for the wrong turn.';
    state.toastT = 99;
    state.mode = 'play';
    state.timeMs = 900;
    LL.update(state, 0); // settle the camera on the player
  }

  // Shot 4 — a finish that lands: on the exit gate, fanfare bursting,
  // end-of-run panel at the side, the maze still visible behind it.
  function shotFinish() {
    LL.startMaze(state, 1);
    state.elapsedMs = 38000; state.stats.steps = 57;
    state.fuel = 48;
    state.toast = ''; state.toastT = 0;
    fillLedger(state, 0.85);
    state.player.gx = state.maze.exit.x;
    state.player.gy = state.maze.exit.y;
    state.player.px = (state.maze.exit.x + 0.5) * C.tile;
    state.player.py = (state.maze.exit.y + 0.5) * C.tile;
    state.player.fromX = state.player.px; state.player.fromY = state.player.py;
    state.player.moveT = 1;
    LL.ledgerVisit(state, state.player.gx, state.player.gy);
    state.exitSeen = true;
    LL.exitFanfare(state);
    // Advance the particles a little so the burst is mid-flight.
    for (var i = 0; i < 10; i++) LL.updateParticles(state, 0.03);
    state.mode = 'mazeDone';
    state.timeMs = 1800;
    LL.update(state, 0);
  }

  var SHOTS = { '1': shotCover, '2': shotTools, '3': shotDeadEnd, '4': shotFinish };

  // ---- boot -----------------------------------------------------------
  function boot() {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (shot && SHOTS[shot]) {
      SHOTS[shot]();
      LL.render(ctx, state);
      window.__shotReady = true;
      return;
    }
    var last = 0;
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      LL.update(state, dt);
      LL.render(ctx, state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  boot();
})();
