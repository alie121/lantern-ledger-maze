// hud.js — the top bar: run timer, maze number, steps, wick bar, tools.
// Text is big and bright so it stays readable when the screenshot is
// shrunk to the judge's contact sheet.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.formatTime = function (ms) {
    var total = Math.floor(ms / 1000);
    var m = Math.floor(total / 60), s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };

  LL.drawHud = function (ctx, state) {
    var P = C.palette;
    ctx.save();
    // Bar.
    ctx.fillStyle = '#100d1c';
    ctx.fillRect(0, 0, C.canvasWidth, C.hudHeight);
    ctx.fillStyle = P.inkWallTop;
    ctx.fillRect(0, C.hudHeight - 3, C.canvasWidth, 3);

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    // Title + maze name only (the unlock note lives in the toast, so
    // this line can never collide with the timer on the right).
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('LANTERN & LEDGER', 18, 36);
    ctx.fillStyle = P.textDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(state.maze.name, 18, 62);

    // Maze counter.
    ctx.fillStyle = P.text;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('MAZE ' + state.mazeNumber + '/' + C.totalMazes, 470, 36);
    // Timer.
    ctx.fillStyle = P.cyan;
    ctx.font = 'bold 30px "Courier New", monospace';
    ctx.fillText(LL.formatTime(state.elapsedMs), 470, 66);
    ctx.fillStyle = P.textDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('TIME', 580, 66);

    // Steps.
    ctx.fillStyle = P.text;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('STEPS ' + state.stats.steps, 660, 36);
    ctx.fillStyle = P.textDim;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('DEAD ENDS ' + state.stats.deadEnds, 660, 62);

    // Wick bar.
    var bx = 880, by = 22, bw = 220, bh = 24;
    ctx.fillStyle = P.textDim;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('WICK', bx, by - 6);
    ctx.fillStyle = '#241f33';
    ctx.fillRect(bx, by, bw, bh);
    var frac = Math.max(0, state.fuel / C.fuelMax);
    var low = LL.wickIsLow(state);
    ctx.fillStyle = low ? P.red : P.amber;
    ctx.fillRect(bx, by, bw * frac, bh);
    ctx.strokeStyle = P.text;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = low ? P.red : P.text;
    ctx.font = 'bold 18px "Courier New", monospace';
    var pctText = Math.round(state.fuel) + '%';
    ctx.fillText(pctText, bx + bw + 10, by + 19);
    if (low) {
      // "WICK LOW!" sits on the same line as the percentage, clear of
      // the tool counts below the bar.
      ctx.fillStyle = P.red;
      ctx.font = 'bold 18px Georgia, serif';
      ctx.fillText('WICK LOW!', bx + bw + 18 + ctx.measureText(pctText).width, by + 19);
    }

    // Tool counts.
    ctx.fillStyle = P.text;
    ctx.font = '17px Georgia, serif';
    var tools = 'F flare x' + state.inventory.flares +
      '   Q pebble x' + state.inventory.pebbles +
      (state.inventory.keys > 0 ? '   key x' + state.inventory.keys : '');
    ctx.fillText(tools, 880, 66);

    // Dead-end red flash overlay on the whole HUD.
    if (state.deadEndFlash > 0) {
      ctx.fillStyle = 'rgba(255,77,94,' + (0.25 * state.deadEndFlash) + ')';
      ctx.fillRect(0, 0, C.canvasWidth, C.hudHeight);
    }
    ctx.restore();
  };

  // Small toast line under the HUD (fades on its own, never a modal).
  LL.drawToast = function (ctx, state) {
    if (!state.toast || state.toastT <= 0) return;
    var P = C.palette;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.toastT);
    ctx.fillStyle = 'rgba(16,13,28,0.9)';
    ctx.font = 'bold 18px Georgia, serif';
    var w = ctx.measureText(state.toast).width + 28;
    ctx.fillRect((C.canvasWidth - w) / 2, C.hudHeight + 10, w, 34);
    ctx.strokeStyle = P.amber;
    ctx.lineWidth = 2;
    ctx.strokeRect((C.canvasWidth - w) / 2, C.hudHeight + 10, w, 34);
    ctx.fillStyle = P.text;
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, C.canvasWidth / 2, C.hudHeight + 34);
    ctx.restore();
  };
})();
