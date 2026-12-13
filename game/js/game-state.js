// game-state.js — the state machine: title, play, pause, maze-done,
// run-done, and wick-out. Builds a fresh maze from the difficulty table
// and moves the player one cell at a time.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.newState = function () {
    return {
      mode: 'title',           // title | play | pause | mazeDone | runDone | wickOut
      mazeNumber: 1,
      params: LL.mazeParams(1),
      maze: null,
      player: null,
      visited: new Set(),
      deadEndCells: new Set(),
      flares: [],
      pebbleAnchor: null,
      inventory: { flares: 3, pebbles: 0, keys: 0 },
      fuel: C.fuelMax,
      elapsedMs: 0,
      stats: LL.newStats(),
      bestMs: LL.loadBest(),
      particles: [],
      toast: '', toastT: 0,
      deadEndFlash: 0,
      inDeadEnd: false,
      exitSeen: false,
      rng: LL.mulberry32(0xA11CE + 7919),
      cam: { x: 0, y: 0 },
      timeMs: 0,
      mazeDoneAt: 0,
      wickOutAt: 0
    };
  };

  // Start (or restart) a maze by number. Keeps run stats across mazes.
  LL.startMaze = function (state, n) {
    state.mazeNumber = n;
    state.params = LL.mazeParams(n);
    state.maze = LL.generateMaze(state.params);
    state.visited = new Set();
    state.deadEndCells = new Set();
    state.flares = [];
    state.pebbleAnchor = null;
    state.inventory = {
      flares: state.params.flares,
      pebbles: state.params.pebbles,
      keys: 0
    };
    state.fuel = state.params.fuelStart;
    state.elapsedMs = 0;
    state.particles = [];
    state.toast = state.params.unlockNote;
    state.toastT = 4;
    state.deadEndFlash = 0;
    state.inDeadEnd = false;
    state.exitSeen = false;
    state.rng = LL.mulberry32(state.params.seed);
    state.player = {
      gx: state.maze.start.x, gy: state.maze.start.y,
      px: (state.maze.start.x + 0.5) * C.tile,
      py: (state.maze.start.y + 0.5) * C.tile,
      fromX: (state.maze.start.x + 0.5) * C.tile,
      fromY: (state.maze.start.y + 0.5) * C.tile,
      moveT: 1, dir: 'E'
    };
    LL.ledgerVisit(state, state.player.gx, state.player.gy);
    state.mode = 'play';
  };

  // Begin a whole new run from maze 1.
  LL.startRun = function (state) {
    state.stats = LL.newStats();
    state.bestMs = LL.loadBest();
    LL.startMaze(state, 1);
  };

  // Advance to the next maze, or finish the run.
  LL.nextMaze = function (state) {
    if (state.mazeNumber >= C.totalMazes) {
      state.mode = 'runDone';
      return;
    }
    LL.startMaze(state, state.mazeNumber + 1);
  };

  // Try to step the player by (dx, dy) char cells. Handles walls,
  // one-way doors, pickups, dead-end cost, and the exit.
  LL.tryStep = function (state, dx, dy) {
    if (state.mode !== 'play' || state.player.moveT < 1) return false;
    var p = state.player, m = state.maze;
    var nx = p.gx + dx, ny = p.gy + dy;
    // One-way door: it only blocks travelling west through its cell
    // (entering it from the east, or leaving it westward).
    if (m.oneWay && dx < 0 && (nx === m.oneWay.x && ny === m.oneWay.y ||
        p.gx === m.oneWay.x && p.gy === m.oneWay.y)) {
      LL.setToast(state, 'One-way door — it only opens eastward.');
      return false;
    }
    if (!LL.isWalkable(m, nx, ny)) return false;
    p.dir = dx > 0 ? 'E' : dx < 0 ? 'W' : dy > 0 ? 'S' : 'N';
    p.fromX = p.px; p.fromY = p.py;
    p.gx = nx; p.gy = ny;
    p.moveT = 0;
    state.stats.steps++;
    LL.ledgerVisit(state, nx, ny);
    LL.audioBlip('step');
    // Pickups on the new cell.
    for (var i = 0; i < m.oils.length; i++) {
      var o = m.oils[i];
      if (!o.taken && o.x === nx && o.y === ny) {
        o.taken = true;
        LL.refillWick(state, C.fuelOilPickup);
        LL.setToast(state, 'Oil flask — wick +22.');
        LL.audioBlip('oil');
      }
    }
    if (m.keyCell && !m.keyCell.taken && m.keyCell.x === nx && m.keyCell.y === ny) {
      m.keyCell.taken = true;
      state.inventory.keys++;
      LL.setToast(state, 'Brass key found — a locked door can open now.');
      LL.audioBlip('key');
    }
    // Dead-end check: stepping into one costs wick and is marked.
    if (LL.isDeadEnd(m, nx, ny)) {
      state.inDeadEnd = true;
      state.deadEndCells.add(nx + ',' + ny);
      LL.setToast(state, 'DEAD END — the wick pays for the wrong turn.');
      LL.audioBlip('deadend');
      if (LL.payDeadEndCost(state)) { LL.wickOut(state); return true; }
    } else {
      state.inDeadEnd = false;
    }
    LL.updateExitSeen(state);
    if (LL.onExit(state)) LL.finishMaze(state);
    return true;
  };

  // The player reached the exit gate.
  LL.finishMaze = function (state) {
    state.bestMs = LL.recordMazeFinish(state);
    state.mazeDoneAt = state.timeMs;
    LL.exitFanfare(state);
    LL.audioBlip('exit');
    state.mode = 'mazeDone';
  };

  // The wick burned out: the run ends in darkness.
  LL.wickOut = function (state) {
    state.wickOutAt = state.timeMs;
    LL.audioBlip('dark');
    state.mode = 'wickOut';
  };

  // Per-frame update: movement tween, burn, particles, toasts, camera.
  LL.update = function (state, dtSec) {
    state.timeMs += dtSec * 1000;
    if (state.toastT > 0) state.toastT -= dtSec;
    if (state.deadEndFlash > 0) state.deadEndFlash = Math.max(0, state.deadEndFlash - dtSec * 1.5);
    LL.updateParticles(state, dtSec);
    if (state.mode === 'play') {
      state.elapsedMs += dtSec * 1000;
      if (LL.burnWick(state, dtSec)) LL.wickOut(state);
    }
    // Movement tween.
    var p = state.player;
    if (p && p.moveT < 1) {
      p.moveT = Math.min(1, p.moveT + (dtSec * 1000) / C.moveMs);
      var e = p.moveT * p.moveT * (3 - 2 * p.moveT); // smoothstep
      var tx = (p.gx + 0.5) * C.tile, ty = (p.gy + 0.5) * C.tile;
      p.px = p.fromX + (tx - p.fromX) * e;
      p.py = p.fromY + (ty - p.fromY) * e;
    }
    // Camera follows the player, clamped to the maze.
    if (p) {
      var mw = state.maze.W * C.tile, mh = state.maze.H * C.tile;
      var vw = C.canvasWidth, vh = C.canvasHeight - C.hudHeight;
      var tx2 = p.px - vw / 2, ty2 = p.py - C.hudHeight - vh / 2;
      state.cam.x = Math.max(0, Math.min(Math.max(0, mw - vw), tx2));
      state.cam.y = Math.max(0, Math.min(Math.max(0, mh - vh), ty2));
    }
  };
})();
