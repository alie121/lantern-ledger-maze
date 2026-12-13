// config.js — every tunable constant for LANTERN & LEDGER lives here.
// Palette: "neon-ink on dark paper" — thick ink walls, dark corridors,
// warm lantern amber, cyan exit. High contrast so the exit is findable.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});

  LL.CONFIG = {
    canvasWidth: 1280,
    canvasHeight: 720,
    tile: 40,                 // maze tile size in px (big, readable when shrunk)
    hudHeight: 76,            // top HUD bar height
    totalMazes: 9,            // a full run is 9 mazes
    moveMs: 150,              // ms per cell step (responsive but weighty)
    fuelMax: 100,             // lantern wick, 0..100
    fuelBurnPerSec: 0.55,     // passive burn while exploring
    fuelDeadEndCost: 6,       // extra wick lost for entering a dead end
    fuelOilPickup: 22,        // wick restored by an oil flask
    fuelShortcutCost: 15,     // wick paid to break a cracked shortcut wall
    fuelTeleportCost: 10,     // wick paid to teleport back to a pebble
    lanternRadiusBase: 185,   // px of clear vision at full wick
    lanternRadiusMin: 78,     // px when the wick is nearly gone
    palette: {
      paper: '#0b0a12',
      paperLight: '#14121f',
      inkWall: '#2e2a4a',     // thick ink walls
      inkWallTop: '#4a4470',
      corridor: '#171423',
      corridorSeen: '#1e1a30',
      floorSpeck: '#221d38',
      amber: '#ffb347',       // lantern warmth
      amberDim: '#c98a2e',
      cyan: '#39e6d6',        // the exit — always the brightest thing
      cyanDim: '#1d8f86',
      red: '#ff4d5e',         // danger / nearly-empty wick
      parchment: '#f2e7c9',   // ledger paper
      text: '#f5efdd',
      textDim: '#b9b09a',
      gold: '#ffd166'
    },
    keys: {
      up: ['ArrowUp', 'KeyW'],
      down: ['ArrowDown', 'KeyS'],
      left: ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      flare: ['KeyF'],
      pebble: ['KeyQ'],
      interact: ['KeyE', 'Space'],
      pause: ['KeyP', 'Escape'],
      confirm: ['Enter']
    }
  };
})();
