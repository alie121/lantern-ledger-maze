// lantern.js — the lantern: vision radius, wick burn, flicker, and the
// cost of a wrong turn. The lantern is the game's clock and its risk.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  // Current clear-vision radius in px. Shrinks as the wick burns down,
  // and flickers a little so the light feels alive.
  LL.lanternRadius = function (state, timeMs) {
    var frac = Math.max(0, state.fuel / C.fuelMax);
    var base = C.lanternRadiusMin + (C.lanternRadiusBase - C.lanternRadiusMin) * frac;
    var flicker = 1 + 0.03 * Math.sin(timeMs / 90) + 0.015 * Math.sin(timeMs / 37);
    return base * flicker;
  };

  // Burn wick for dt seconds of play. Returns true when the wick dies.
  LL.burnWick = function (state, dtSec) {
    if (state.mode !== 'play') return false;
    var rate = state.params.burn;
    if (state.inDeadEnd) rate *= 2; // dead ends burn twice as fast
    state.fuel = Math.max(0, state.fuel - rate * dtSec);
    if (state.fuel <= 0) {
      state.fuel = 0;
      return true; // wick out — the run ends in darkness
    }
    return false;
  };

  // Entering a dead end costs wick immediately: a wrong turn has a price.
  LL.payDeadEndCost = function (state) {
    var cost = C.fuelDeadEndCost;
    if (state.mazeNumber >= 8) cost *= 2;
    state.fuel = Math.max(0, state.fuel - cost);
    state.deadEndFlash = 1; // HUD red flash, decays in renderer
    state.stats.deadEnds++;
    return state.fuel <= 0;
  };

  // Picking up an oil flask refills the wick.
  LL.refillWick = function (state, amount) {
    state.fuel = Math.min(C.fuelMax, state.fuel + amount);
  };

  // Is the wick low enough that the HUD bar should go red?
  LL.wickIsLow = function (state) { return state.fuel <= 25; };

  // Draw the darkness mask over the maze area: everything outside the
  // lantern's glow (plus planted flares) is hidden in ink.
  LL.drawDarkness = function (ctx, state, cam, timeMs) {
    var W = C.canvasWidth, H = C.canvasHeight;
    var px = state.player.px - cam.x, py = state.player.py - cam.y;
    ctx.save();
    ctx.fillStyle = 'rgba(5,4,10,0.86)';
    ctx.fillRect(0, C.hudHeight, W, H - C.hudHeight);
    ctx.globalCompositeOperation = 'destination-out';
    var r = LL.lanternRadius(state, timeMs);
    var g = ctx.createRadialGradient(px, py, r * 0.15, px, py, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    // Planted flares punch their own holes in the dark.
    for (var i = 0; i < state.flares.length; i++) {
      var f = state.flares[i];
      var fx = f.px - cam.x, fy = f.py - cam.y;
      var fg = ctx.createRadialGradient(fx, fy, 8, fx, fy, 120);
      fg.addColorStop(0, 'rgba(0,0,0,0.95)');
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(fx, fy, 120, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
})();
