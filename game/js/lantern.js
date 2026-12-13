// lantern.js — the lantern: vision radius, wick burn, flicker, and the
// cost of a wrong turn. The lantern is the game's clock and its risk.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  // The flicker multiplier for the light: a gentle breathing at full
  // wick, growing and quickening when the wick is low — the lantern is
  // struggling. Pure function of in-game time, so it is deterministic.
  LL.wickFlicker = function (state, timeMs) {
    var low = LL.wickIsLow(state) ? 1 : 0;
    return 1 + 0.03 * Math.sin(timeMs / 90) + 0.015 * Math.sin(timeMs / 37)
      + low * (0.045 * Math.sin(timeMs / 23) + 0.02 * Math.sin(timeMs / 11));
  };

  // Current clear-vision radius in px. Shrinks as the wick burns down.
  LL.lanternRadius = function (state, timeMs) {
    var frac = Math.max(0, state.fuel / C.fuelMax);
    var base = C.lanternRadiusMin + (C.lanternRadiusBase - C.lanternRadiusMin) * frac;
    return base * LL.wickFlicker(state, timeMs);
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
  // lantern's glow (plus planted flares) is hidden in ink. The mask is
  // built on an offscreen canvas so punching holes in it never erases
  // the maze drawn underneath on the main canvas.
  LL._darkCanvas = null;
  LL.drawDarkness = function (ctx, state, cam, timeMs) {
    var W = C.canvasWidth, H = C.canvasHeight;
    if (!LL._darkCanvas) {
      LL._darkCanvas = document.createElement('canvas');
      LL._darkCanvas.width = W;
      LL._darkCanvas.height = H;
    }
    var dark = LL._darkCanvas.getContext('2d');
    dark.clearRect(0, 0, W, H);
    dark.fillStyle = 'rgba(5,4,10,0.78)';
    dark.fillRect(0, C.hudHeight, W, H - C.hudHeight);
    dark.globalCompositeOperation = 'destination-out';
    var px = state.player.px - cam.x, py = state.player.py - cam.y;
    var r = LL.lanternRadius(state, timeMs);
    var g = dark.createRadialGradient(px, py, r * 0.15, px, py, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dark.fillStyle = g;
    dark.beginPath(); dark.arc(px, py, r, 0, Math.PI * 2); dark.fill();
    // Planted flares punch their own holes in the dark.
    for (var i = 0; i < state.flares.length; i++) {
      var f = state.flares[i];
      var fx = f.px - cam.x, fy = f.py - cam.y;
      var fg = dark.createRadialGradient(fx, fy, 8, fx, fy, 120);
      fg.addColorStop(0, 'rgba(0,0,0,0.95)');
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      dark.fillStyle = fg;
      dark.beginPath(); dark.arc(fx, fy, 120, 0, Math.PI * 2); dark.fill();
    }
    dark.globalCompositeOperation = 'source-over';
    ctx.drawImage(LL._darkCanvas, 0, 0);
  };
})();
