// input.js — keyboard and mouse. Movement is buffered so holding a
// direction walks smoothly; tools fire on single presses.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.attachInput = function (state) {
    var held = {};
    var queue = [];

    function dirOf(code) {
      if (C.keys.up.indexOf(code) >= 0) return [0, -1];
      if (C.keys.down.indexOf(code) >= 0) return [0, 1];
      if (C.keys.left.indexOf(code) >= 0) return [-1, 0];
      if (C.keys.right.indexOf(code) >= 0) return [1, 0];
      return null;
    }

    window.addEventListener('keydown', function (ev) {
      var code = ev.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) >= 0) {
        ev.preventDefault();
      }
      LL.audioUnlock();
      if (ev.repeat) return;
      // Pause-menu accessibility toggles: S cycles shake 100/50/OFF,
      // F toggles reduce flashing. Saved at once, so they survive reloads.
      if (state.mode === 'pause' && code === 'KeyS') {
        state.settings.shake = state.settings.shake >= 1 ? 0.5 :
          state.settings.shake >= 0.5 ? 0 : 1;
        LL.saveSettings(state.settings);
        LL.audioBlip('step'); // small-tier tick for the toggle
        LL.setToast(state, 'Screen shake: ' +
          (state.settings.shake >= 1 ? '100%' : state.settings.shake >= 0.5 ? '50%' : 'OFF'));
        return;
      }
      if (state.mode === 'pause' && code === 'KeyF') {
        state.settings.reduceFlash = !state.settings.reduceFlash;
        LL.saveSettings(state.settings);
        LL.audioBlip('step'); // small-tier tick for the toggle
        LL.setToast(state, 'Reduce flashing: ' + (state.settings.reduceFlash ? 'ON' : 'OFF'));
        return;
      }
      var d = dirOf(code);
      if (d) {
        held[code] = true;
        queue.push(d);
        LL.stepFromQueue(state, queue);
        return;
      }
      if (C.keys.flare.indexOf(code) >= 0 && state.mode === 'play') LL.plantFlare(state);
      if (C.keys.pebble.indexOf(code) >= 0 && state.mode === 'play') LL.usePebble(state);
      if (C.keys.interact.indexOf(code) >= 0 && state.mode === 'play') LL.interact(state);
      if (C.keys.pause.indexOf(code) >= 0) {
        if (state.mode === 'play') state.mode = 'pause';
        else if (state.mode === 'pause') state.mode = 'play';
      }
      if (C.keys.confirm.indexOf(code) >= 0) {
        if (state.mode === 'title') LL.startRun(state);
        else if (state.mode === 'mazeDone') LL.nextMaze(state);
        else if (state.mode === 'runDone' || state.mode === 'wickOut') LL.startRun(state);
      }
    });

    window.addEventListener('keyup', function (ev) {
      delete held[ev.code];
    });

    // Mouse: click a neighbouring floor cell to step toward it; click
    // the ledger to toggle a larger map is not needed — the map is
    // always on screen. Clicking the canvas also unlocks audio.
    var canvas = document.getElementById('game');
    canvas.addEventListener('mousedown', function (ev) {
      LL.audioUnlock();
      if (state.mode !== 'play') return;
      var rect = canvas.getBoundingClientRect();
      var mx = (ev.clientX - rect.left) * (C.canvasWidth / rect.width);
      var my = (ev.clientY - rect.top) * (C.canvasHeight / rect.height);
      var px = state.player.px - state.cam.x, py = state.player.py - state.cam.y;
      var dx = mx - px, dy = my - py;
      if (Math.abs(dx) > Math.abs(dy)) queue.push([dx > 0 ? 1 : -1, 0]);
      else queue.push([0, dy > 0 ? 1 : -1]);
      LL.stepFromQueue(state, queue);
    });

    // Keep stepping while a direction key is held (smooth walking).
    setInterval(function () {
      if (state.mode !== 'play') return;
      var codes = Object.keys(held);
      if (!codes.length) return;
      var d = dirOf(codes[codes.length - 1]);
      if (d) LL.stepFromQueue(state, [d]);
    }, C.moveMs);
  };

  // Try one step from the queue (only the freshest direction).
  LL.stepFromQueue = function (state, queue) {
    if (!queue.length || state.mode !== 'play') return;
    var d = queue[queue.length - 1];
    queue.length = 0;
    LL.tryStep(state, d[0], d[1]);
  };
})();
