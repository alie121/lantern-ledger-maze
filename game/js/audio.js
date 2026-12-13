// audio.js — procedural WebAudio: every sound is synthesized in code,
// no audio files. A soft drone, footstep ticks, pickup chimes, and a
// small fanfare when a maze is finished.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var ctx = null, drone = null;

  function ensureCtx() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, when) {
    var ac = ensureCtx();
    if (!ac) return;
    var t0 = ac.currentTime + (when || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.12, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  // Named one-shot sounds used by the game.
  LL.audioBlip = function (kind) {
    if (kind === 'step') { tone(190, 0.06, 'triangle', 0.05); return; }
    if (kind === 'flare') { tone(520, 0.25, 'sine', 0.12); tone(780, 0.3, 'sine', 0.08, 0.06); return; }
    if (kind === 'pebble') { tone(340, 0.18, 'sine', 0.12); return; }
    if (kind === 'teleport') { tone(880, 0.12, 'sine', 0.12); tone(440, 0.3, 'sine', 0.1, 0.08); return; }
    if (kind === 'door') { tone(220, 0.2, 'square', 0.06); tone(330, 0.25, 'square', 0.05, 0.1); return; }
    if (kind === 'break') { tone(120, 0.3, 'sawtooth', 0.1); tone(90, 0.35, 'sawtooth', 0.08, 0.05); return; }
    if (kind === 'oil') { tone(660, 0.2, 'sine', 0.12); tone(990, 0.28, 'sine', 0.1, 0.07); return; }
    if (kind === 'key') { tone(740, 0.15, 'sine', 0.12); tone(1108, 0.25, 'sine', 0.1, 0.08); return; }
    if (kind === 'deadend') { tone(98, 0.4, 'sawtooth', 0.1); tone(65, 0.5, 'sawtooth', 0.08, 0.1); return; }
    if (kind === 'exit') {
      tone(523, 0.25, 'sine', 0.14);
      tone(659, 0.25, 'sine', 0.14, 0.12);
      tone(784, 0.4, 'sine', 0.14, 0.24);
      tone(1046, 0.6, 'sine', 0.12, 0.36);
      return;
    }
    if (kind === 'dark') { tone(55, 1.2, 'sawtooth', 0.12); return; }
  };

  // Start the low ambient drone (only after a user gesture creates audio).
  LL.audioStartDrone = function () {
    var ac = ensureCtx();
    if (!ac || drone) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator();
      var lg = ac.createGain();
      o.type = 'sine'; o.frequency.value = 55;
      lfo.type = 'sine'; lfo.frequency.value = 0.07;
      lg.gain.value = 0.012;
      g.gain.value = 0.028;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(ac.destination);
      o.start(); lfo.start();
      drone = { o: o, g: g };
    } catch (e) { /* audio is decoration, never fatal */ }
  };

  // Unlock audio on the first gesture (browsers require it).
  LL.audioUnlock = function () {
    var ac = ensureCtx();
    if (ac && ac.state === 'suspended') ac.resume();
    LL.audioStartDrone();
  };
})();
