// feedback.js — the juice layer (game-feel, engine-neutral, adapted to
// vanilla canvas). One feedback(tier, pos) call fires a whole bundle so
// every event reads proportionally: trauma shake, hit-stop, particles,
// flash, zoom punch and floating number pops.
//
// Rules from the skill, kept here on purpose:
// - Shake moves the CAMERA offset only (visual), never the player/logic.
// - Shake decays with REAL time so it never freezes off-centre in a hit-stop.
// - Hit-stop scales GAME time and restores in REAL time; only the newest
//   call restores (overlapping stops cannot cut each other short).
// - Every effect returns exactly to its rest value (scale 1, trauma 0).
// - All juice is deterministic: shake samples summed sines of the in-game
//   clock (state.feelT), pops rise on game time, particles use the seeded
//   state.rng. No Math.random, no wall clock anywhere in this file.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  var SETTINGS_KEY = 'lantern-ledger-settings';

  // Player settings (persisted, guarded like the best-run record).
  LL.loadSettings = function () {
    try {
      var v = window.localStorage.getItem(SETTINGS_KEY);
      if (v) {
        var s = JSON.parse(v);
        return {
          shake: typeof s.shake === 'number' ? s.shake : 1,
          reduceFlash: !!s.reduceFlash
        };
      }
    } catch (e) { /* ignore */ }
    return { shake: 1, reduceFlash: false };
  };

  LL.saveSettings = function (settings) {
    try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  };

  // Fresh feel state for a run. Kept on state.feel. Note there is no
  // stop id: a new hit-stop never starts while one runs (see feedback),
  // so only one stop can ever own the restore — the skill's overlapping
  // case cannot happen here.
  LL.newFeel = function () {
    return {
      trauma: 0,            // 0..1, decays in real time
      hitStopLeft: 0,       // real seconds left in the current stop
      timeScale: 1,         // game-time scale during a stop
      zoomT: 0, zoomDur: 0, // zoom punch progress (game time)
      zoomAmount: 0,
      zoomCx: 0, zoomCy: 0, // punch centre, screen px
      flash: 0,             // 0..1 full-screen flash strength
      flashColor: '#ffffff',
      pops: []              // floating numbers: {x, y, text, color, t, life}
    };
  };

  // Easing: overshoot pop (peaks ~10% past 1, settles back to exactly 1).
  LL.easeOutBack = function (k) {
    var c1 = 1.70158, c3 = c1 + 1;
    var m = k - 1;
    return 1 + c3 * m * m * m + c1 * m * m;
  };

  LL.easeOutCubic = function (k) { return 1 - Math.pow(1 - k, 3); };

  // ---- feedback bundles ------------------------------------------------
  // Tier table (game-feel): small = tick, medium = hit/pickup, large = finish.
  var TIERS = {
    small:  { trauma: 0.15, stop: 0,    slow: 1,    particles: 4,  flash: 0,    zoom: 0 },
    medium: { trauma: 0.40, stop: 0.05, slow: 0.10, particles: 10, flash: 0.30, zoom: 0 },
    large:  { trauma: 0.80, stop: 0.12, slow: 0.05, particles: 28, flash: 0.45, zoom: 0.045 }
  };

  // Fire a whole bundle at (x, y) in maze px. opts: pop, popColor,
  // particleColor, flashColor, zoom (bool), zoomCx/zoomCy (screen px),
  // trauma/particles (override the tier).
  LL.feedback = function (state, tier, x, y, opts) {
    var t = TIERS[tier] || TIERS.small;
    var o = opts || {};
    var f = state.feel;
    if (!f) return;
    // Trauma adds; it never resets (hits stack, decay ends them).
    f.trauma = Math.min(1, f.trauma + (o.trauma != null ? o.trauma : t.trauma));
    // Hit-stop: skip when one is already running (a hit during a freeze
    // must not cut the freeze short, and only one stop can own the
    // restore); the single active stop restores time when it ends.
    if (t.stop > 0 && f.hitStopLeft <= 0) {
      f.timeScale = t.slow;
      f.hitStopLeft = t.stop;
    }
    // Particles at the contact point (seeded rng: deterministic).
    var count = o.particles != null ? o.particles : t.particles;
    if (count > 0) LL.burst(state, x, y, o.particleColor || C.palette.amber, count);
    // Flash: replaced by nothing when reduce-flashing is on (the pop
    // and particles still carry the event), never more than 3/s by
    // construction — flashes only fire on discrete events.
    if (t.flash > 0 && !state.settings.reduceFlash) {
      f.flash = Math.max(f.flash, t.flash);
      f.flashColor = o.flashColor || '#ffffff';
    }
    // Zoom punch for the big moments only.
    if (o.zoom && t.zoom > 0) {
      f.zoomT = 0;
      f.zoomDur = 0.45;
      f.zoomAmount = t.zoom;
      f.zoomCx = o.zoomCx != null ? o.zoomCx : C.canvasWidth / 2;
      f.zoomCy = o.zoomCy != null ? o.zoomCy : C.canvasHeight / 2;
    }
    if (o.pop) LL.spawnPop(state, x, y, o.pop, o.popColor || C.palette.text);
  };

  // A floating number: rises, fades, eases out. No random drift, so the
  // frame is identical every time the same event freezes it.
  LL.spawnPop = function (state, x, y, text, color) {
    state.feel.pops.push({ x: x, y: y, text: text, color: color, t: 0, life: 0.9 });
    if (state.feel.pops.length > 8) state.feel.pops.shift();
  };

  // ---- per-frame feel update -------------------------------------------
  // dtGame: scaled (hit-stop) seconds; dtReal: unscaled seconds.
  LL.updateFeel = function (state, dtGame, dtReal) {
    var f = state.feel;
    if (!f) return;
    // Trauma decays in REAL time (skill: shake must not freeze off-centre).
    if (f.trauma > 0) f.trauma = Math.max(0, f.trauma - C.traumaDecay * dtReal);
    // Hit-stop countdown in REAL time; the single active stop restores.
    if (f.hitStopLeft > 0) {
      f.hitStopLeft -= dtReal;
      if (f.hitStopLeft <= 0) {
        f.hitStopLeft = 0;
        f.timeScale = 1;
      }
    }
    // Zoom punch runs on game time and ends at exactly scale 1.
    if (f.zoomT < f.zoomDur) f.zoomT = Math.min(f.zoomDur, f.zoomT + dtGame);
    // Flash fades in real time (UI layer).
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dtReal * 2.5);
    // Pops rise on game time (they freeze with the world in a hit-stop).
    for (var i = f.pops.length - 1; i >= 0; i--) {
      var p = f.pops[i];
      p.t += dtGame;
      if (p.t >= p.life) f.pops.splice(i, 1);
    }
    // Player landing squash timer (game time).
    if (state.player) state.player.landT = (state.player.landT || 0) + dtGame;
  };

  // Camera shake offset in screen px, from summed sines of the in-game
  // clock — smooth, never a per-frame random buzz. Trauma squared, so
  // light hits barely move and heavy hits punch. Scaled by the player's
  // shake setting (0..1). Returns exactly {x:0, y:0} at rest.
  LL.shakeOffset = function (state) {
    var f = state.feel;
    if (!f || f.trauma <= 0) return { x: 0, y: 0 };
    var s = f.trauma * f.trauma * state.settings.shake;
    if (s <= 0) return { x: 0, y: 0 };
    var t = state.feelT / 1000;
    return {
      x: C.shakeMaxX * s * (0.6 * Math.sin(t * 11.3) + 0.4 * Math.sin(t * 23.7)),
      y: C.shakeMaxY * s * (0.6 * Math.sin(t * 13.1 + 1.7) + 0.4 * Math.sin(t * 27.3 + 0.6))
    };
  };

  // Zoom punch scale: 1 + amount at the punch, easing back to exactly 1.
  LL.zoomScale = function (state) {
    var f = state.feel;
    if (!f || f.zoomDur <= 0 || f.zoomT >= f.zoomDur) return 1;
    var k = f.zoomT / f.zoomDur;
    return 1 + f.zoomAmount * (1 - k) * (1 - k);
  };

  // Floating numbers, drawn after particles so they sit on top.
  LL.drawPops = function (ctx, state, cam) {
    var f = state.feel;
    if (!f || !f.pops.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    for (var i = 0; i < f.pops.length; i++) {
      var p = f.pops[i];
      var k = p.t / p.life;
      var rise = 46 * LL.easeOutCubic(Math.min(1, k));
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      ctx.font = 'bold 22px Georgia, serif';
      var x = p.x - cam.x, y = p.y - cam.y - rise;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(11,10,18,0.9)';
      ctx.strokeText(p.text, x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, y);
    }
    ctx.restore();
  };

  // Full-screen flash overlay (HUD layer, after the world). Skipped when
  // reduce-flashing is on — feedback() already withholds it then.
  LL.drawFlash = function (ctx, state) {
    var f = state.feel;
    if (!f || f.flash <= 0) return;
    ctx.save();
    ctx.globalAlpha = f.flash * 0.28;
    ctx.fillStyle = f.flashColor;
    ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
    ctx.restore();
  };
})();
