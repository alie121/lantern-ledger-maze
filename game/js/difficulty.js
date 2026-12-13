// difficulty.js — why each maze is harder than the last.
// Every maze grows, branches more, and unlocks a new tool or obstacle,
// so the difficulty curve has a reason, not just bigger numbers.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});

  // Maze n is 1-based. Returns the build parameters for that maze.
  LL.mazeParams = function (n) {
    var p = {
      mazeNumber: n,
      cols: 9 + 2 * n,            // 11 .. 27 cells wide
      rows: 7 + n,               // 8 .. 16 cells tall
      seed: 0xA11CE + n * 7919,  // fixed seed per maze: same run, same mazes
      extraLoops: Math.min(2 + n, 10),
      hasLockedDoor: false,
      hasOneWay: false,
      hasShortcut: false,
      flares: 2,
      pebbles: 0,
      fuelStart: 100,
      burn: 0.45 + n * 0.05,     // the wick burns faster deeper in
      name: '',
      unlockNote: ''
    };
    if (n === 1) {
      p.name = 'The Vestibule';
      p.flares = 3;
      p.unlockNote = 'Flare: press F to plant a light that marks the route.';
    } else if (n === 2) {
      p.name = 'The Stacks';
      p.flares = 3;
      p.hasLockedDoor = true;
      p.unlockNote = 'Locked door: find the brass key off the main path. Ember caches hide in dead ends.';
    } else if (n === 3) {
      p.name = 'The Long Gallery';
      p.flares = 3;
      p.pebbles = 2;
      p.hasLockedDoor = true;
      p.unlockNote = 'Teleport pebble: Q plants an anchor, Q again jumps back.';
    } else if (n === 4) {
      p.name = 'The One-Way Halls';
      p.flares = 3;
      p.pebbles = 2;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.unlockNote = 'One-way doors: they only open eastward. Choose carefully.';
    } else if (n === 5) {
      p.name = 'The Cracked Vault';
      p.flares = 4;
      p.pebbles = 2;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.hasShortcut = true;
      p.unlockNote = 'Cracked wall: press E beside it, pay 15 wick, break through.';
    } else if (n === 6) {
      p.name = 'The Deep Shelves';
      p.flares = 4;
      p.pebbles = 2;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.hasShortcut = true;
      p.unlockNote = 'The wick burns faster now. Oil flasks are your lifeline.';
    } else if (n === 7) {
      p.name = 'The Ink Sea';
      p.flares = 4;
      p.pebbles = 3;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.hasShortcut = true;
      p.unlockNote = 'Branches everywhere. Your ledger is the only map that matters.';
    } else if (n === 8) {
      p.name = 'The Final Ledger';
      p.flares = 5;
      p.pebbles = 3;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.hasShortcut = true;
      p.unlockNote = 'Almost out. Every dead end now costs double wick.';
    } else {
      p.name = 'The Archivist';
      p.flares = 5;
      p.pebbles = 3;
      p.hasLockedDoor = true;
      p.hasOneWay = true;
      p.hasShortcut = true;
      p.unlockNote = 'The last maze. The exit is far, the wick is thin.';
    }
    return p;
  };

  // Short label the HUD shows for the current maze's new mechanic.
  LL.mazeUnlockText = function (n) { return LL.mazeParams(n).unlockNote; };
})();
