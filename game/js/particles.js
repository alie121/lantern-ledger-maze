// particles.js — small burst particles: flare sparks, teleport motes,
// wall-break rubble, and the exit fanfare. Pure canvas, no assets.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.burst = function (state, x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2 + (state.rng ? state.rng() : 0) * 0.6;
      var sp = 40 + (state.rng ? state.rng() : 0.5) * 140;
      state.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0.7 + (state.rng ? state.rng() : 0.5) * 0.5, t: 0,
        color: color, size: 2 + (state.rng ? state.rng() : 0.5) * 3
      });
    }
  };

  // The finish fanfare: a rising ring of cyan and gold sparks.
  LL.exitFanfare = function (state) {
    var ex = (state.maze.exit.x + 0.5) * C.tile;
    var ey = (state.maze.exit.y + 0.5) * C.tile;
    LL.burst(state, ex, ey, C.palette.cyan, 40);
    LL.burst(state, ex, ey, C.palette.gold, 30);
    LL.burst(state, ex, ey, '#eafffb', 20);
  };

  LL.updateParticles = function (state, dtSec) {
    for (var i = state.particles.length - 1; i >= 0; i--) {
      var p = state.particles[i];
      p.t += dtSec;
      if (p.t >= p.life) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vy += 160 * dtSec; // gentle gravity
      p.vx *= (1 - 1.2 * dtSec);
    }
  };

  LL.drawParticles = function (ctx, state, cam) {
    ctx.save();
    for (var i = 0; i < state.particles.length; i++) {
      var p = state.particles[i];
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  };
})();
