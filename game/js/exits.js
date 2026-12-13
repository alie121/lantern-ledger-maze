// exits.js — the exit gate: glowing, marked, worth finding, and the
// subtle hint arrow that points toward it when it is off-screen.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  // Has the player seen the exit (close enough that the lantern touches it)?
  LL.updateExitSeen = function (state) {
    var dx = state.maze.exit.x - state.player.gx;
    var dy = state.maze.exit.y - state.player.gy;
    if (dx * dx + dy * dy <= 25) state.exitSeen = true;
  };

  // Is the player standing on the exit gate?
  LL.onExit = function (state) {
    return state.player.gx === state.maze.exit.x && state.player.gy === state.maze.exit.y;
  };

  // Draw the exit gate: a bright cyan arch with a halo, plus a label.
  LL.drawExit = function (ctx, state, cam, timeMs) {
    var P = C.palette;
    var ex = (state.maze.exit.x + 0.5) * C.tile - cam.x;
    var ey = (state.maze.exit.y + 0.5) * C.tile - cam.y;
    var pulse = 1 + 0.12 * Math.sin(timeMs / 300);
    ctx.save();
    // Halo.
    var g = ctx.createRadialGradient(ex, ey, 4, ex, ey, 70 * pulse);
    g.addColorStop(0, 'rgba(57,230,214,0.55)');
    g.addColorStop(1, 'rgba(57,230,214,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ex, ey, 70 * pulse, 0, Math.PI * 2); ctx.fill();
    // Arch: two pillars and a lintel.
    ctx.fillStyle = P.cyan;
    ctx.fillRect(ex - 16, ey - 18, 7, 36);
    ctx.fillRect(ex + 9, ey - 18, 7, 36);
    ctx.fillRect(ex - 16, ey - 18, 32, 7);
    // The gate's heart.
    ctx.fillStyle = '#eafffb';
    ctx.beginPath(); ctx.arc(ex, ey + 2, 6 * pulse, 0, Math.PI * 2); ctx.fill();
    // Label, big enough to read when shrunk.
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = P.cyan;
    ctx.fillText('EXIT', ex, ey - 28);
    ctx.restore();
  };

  // Subtle hint arrow at the screen edge, pointing toward the exit when
  // the gate is off-screen. Faint so it guides without solving the maze.
  LL.drawExitHint = function (ctx, state, cam) {
    var P = C.palette;
    var ex = (state.maze.exit.x + 0.5) * C.tile - cam.x;
    var ey = (state.maze.exit.y + 0.5) * C.tile - cam.y;
    var inView = ex > 40 && ex < C.canvasWidth - 40 &&
      ey > C.hudHeight + 40 && ey < C.canvasHeight - 40;
    if (inView || !state.exitSeen) return;
    var cx = C.canvasWidth / 2, cy = (C.hudHeight + C.canvasHeight) / 2;
    var ang = Math.atan2(ey - cy, ex - cx);
    var ax = cx + Math.cos(ang) * 300, ay = cy + Math.sin(ang) * 220;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = P.cyan;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
})();
