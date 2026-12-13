// ledger-map.js — the ledger: a map that fills itself in as you explore.
// Every corridor you walk is inked onto the parchment; corridors you
// have not walked stay blank. The ledger is the game's memory.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.LEDGER = { x: 1000, y: 88, w: 264, h: 196 };

  // Mark a char cell as explored (called whenever the player steps).
  LL.ledgerVisit = function (state, gx, gy) {
    state.visited.add(gx + ',' + gy);
  };

  // Fraction of the maze's floor that the ledger has recorded.
  LL.ledgerCoverage = function (state) {
    var floor = 0;
    for (var y = 0; y < state.maze.H; y++) {
      for (var x = 0; x < state.maze.W; x++) {
        if (state.maze.grid[y][x] !== '#') floor++;
      }
    }
    return floor ? state.visited.size / floor : 0;
  };

  // Draw the ledger panel: parchment, inked corridors, exit mark, player dot.
  LL.drawLedger = function (ctx, state) {
    var L = LL.LEDGER, P = C.palette;
    ctx.save();
    // Parchment card.
    ctx.fillStyle = 'rgba(242,231,201,0.96)';
    ctx.fillRect(L.x, L.y, L.w, L.h);
    ctx.strokeStyle = '#8a7a52';
    ctx.lineWidth = 3;
    ctx.strokeRect(L.x, L.y, L.w, L.h);
    // Title: short, so it can never be clipped by the panel edge.
    ctx.fillStyle = '#3a2f1a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('LEDGER', L.x + 10, L.y + 22);
    var pct = Math.round(LL.ledgerCoverage(state) * 100);
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#6b5a33';
    ctx.fillText(state.maze.name + ' · ' + pct + '% charted', L.x + 10, L.y + 40);

    // Map area: scale the maze to fit the panel.
    var mapX = L.x + 10, mapY = L.y + 48, mapW = L.w - 20, mapH = L.h - 58;
    var s = Math.min(mapW / state.maze.W, mapH / state.maze.H);
    var ox = mapX + (mapW - s * state.maze.W) / 2;
    var oy = mapY + (mapH - s * state.maze.H) / 2;
    // Inked corridors: only what has been explored.
    ctx.fillStyle = '#2e2a4a';
    state.visited.forEach(function (key) {
      var parts = key.split(',');
      var gx = +parts[0], gy = +parts[1];
      ctx.fillRect(ox + gx * s, oy + gy * s, Math.ceil(s), Math.ceil(s));
    });
    // Dead-end corridors get a small red tick: the ledger remembers mistakes.
    ctx.fillStyle = '#b03040';
    state.deadEndCells.forEach(function (key) {
      var parts = key.split(',');
      var gx = +parts[0], gy = +parts[1];
      ctx.fillRect(ox + gx * s + s * 0.25, oy + gy * s + s * 0.25, Math.max(2, s * 0.5), Math.max(2, s * 0.5));
    });
    // Exit: drawn once the player has seen it (or it is adjacent to
    // explored ground), so the map stays honest.
    if (state.exitSeen) {
      ctx.fillStyle = P.cyanDim;
      ctx.beginPath();
      ctx.arc(ox + (state.maze.exit.x + 0.5) * s, oy + (state.maze.exit.y + 0.5) * s,
        Math.max(4, s * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    // Player dot.
    ctx.fillStyle = P.amberDim;
    ctx.beginPath();
    ctx.arc(ox + (state.player.gx + 0.5) * s, oy + (state.player.gy + 0.5) * s,
      Math.max(3, s * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
})();
