// renderer.js — draws everything: the ink maze, the player and their
// lantern, pickups, doors, the exit, the ledger, the HUD, and the
// title / pause / end screens. One canvas, no assets.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var C = LL.CONFIG;

  LL.render = function (ctx, state) {
    var P = C.palette;
    ctx.clearRect(0, 0, C.canvasWidth, C.canvasHeight);
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);

    if (state.mode === 'title') { LL.drawTitle(ctx, state); return; }
    if (!state.maze) return;

    // Juice: trauma shake moves the WORLD camera only (the HUD stays
    // put), and a zoom punch scales the world around the exit. The
    // ledger, HUD, toasts and panels never shake or zoom.
    var shake = LL.shakeOffset(state);
    var renderCam = { x: state.cam.x + shake.x, y: state.cam.y + shake.y };
    var zoom = LL.zoomScale(state);
    var realCam = state.cam;
    state.cam = renderCam;
    ctx.save();
    if (zoom !== 1) {
      var fz = state.feel;
      ctx.translate(fz.zoomCx, fz.zoomCy);
      ctx.scale(zoom, zoom);
      ctx.translate(-fz.zoomCx, -fz.zoomCy);
    }
    LL.drawMaze(ctx, state);
    LL.drawPickups(ctx, state);
    LL.drawExit(ctx, state, renderCam, state.timeMs);
    LL.drawPlayer(ctx, state);
    LL.drawDarkness(ctx, state, renderCam, state.timeMs);
    // The exit gate is a beacon: it glows through the dark so it is
    // always findable, even from the far side of the maze.
    LL.drawExit(ctx, state, renderCam, state.timeMs);
    // Particles after the darkness so the finish fanfare pops.
    LL.drawParticles(ctx, state, renderCam);
    LL.drawExitHint(ctx, state, renderCam);
    ctx.restore();
    state.cam = realCam;
    // The end-of-maze panel already reports the ledger, so the ledger
    // steps aside and never fights the panel for the corner.
    if (state.mode !== 'mazeDone' && state.mode !== 'runDone' && state.mode !== 'wickOut') {
      LL.drawLedger(ctx, state);
    }
    LL.drawHud(ctx, state);
    LL.drawToast(ctx, state);
    LL.drawHint(ctx, state);
    LL.drawFlash(ctx, state);
    if (state.mode === 'pause') LL.drawPause(ctx, state);
    if (state.mode === 'mazeDone') LL.drawMazeDone(ctx, state);
    if (state.mode === 'runDone') LL.drawRunDone(ctx, state);
    if (state.mode === 'wickOut') LL.drawWickOut(ctx, state);
    // Floating numbers last, on top of every panel: the feedback they
    // carry (a wick cost, a pickup) must stay legible even when the
    // toast or a panel sits over the spot where they rise.
    LL.drawPops(ctx, state, renderCam);
  };

  // The maze itself: thick ink walls with a lighter top edge, dark
  // corridors with a faint speckled floor so depth reads at a glance.
  LL.drawMaze = function (ctx, state) {
    var P = C.palette, m = state.maze, cam = state.cam, T = C.tile;
    var x0 = Math.max(0, Math.floor(cam.x / T) - 1);
    var y0 = Math.max(0, Math.floor(cam.y / T) - 1);
    var x1 = Math.min(m.W - 1, Math.ceil((cam.x + C.canvasWidth) / T) + 1);
    var y1 = Math.min(m.H - 1, Math.ceil((cam.y + C.canvasHeight) / T) + 1);
    for (var gy = y0; gy <= y1; gy++) {
      for (var gx = x0; gx <= x1; gx++) {
        var sx = gx * T - cam.x, sy = gy * T - cam.y;
        var c = m.grid[gy][gx];
        if (c === '#') {
          ctx.fillStyle = P.inkWall;
          ctx.fillRect(sx, sy, T, T);
          ctx.fillStyle = P.inkWallTop;
          ctx.fillRect(sx, sy, T, 5);
          ctx.fillStyle = P.paperLight;
          ctx.fillRect(sx + 4, sy + 8, T - 8, T - 12);
        } else {
          ctx.fillStyle = state.visited.has(gx + ',' + gy) ? P.corridorSeen : P.corridor;
          ctx.fillRect(sx, sy, T, T);
          // Floor speckles, seeded by position so they never shimmer.
          var h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
          ctx.fillStyle = P.floorSpeck;
          ctx.fillRect(sx + 8 + (h % 20), sy + 10 + ((h >> 5) % 16), 3, 3);
          ctx.fillRect(sx + 22 - (h % 12), sy + 24 - ((h >> 9) % 12), 2, 2);
        }
        if (c === 'D') {
          ctx.fillStyle = m.door && m.door.open ? '#3a2f1a' : P.gold;
          ctx.fillRect(sx + 4, sy, T - 8, T);
          ctx.fillStyle = '#241f33';
          ctx.font = 'bold 18px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(m.door && m.door.open ? 'OPEN' : 'KEY', sx + T / 2, sy + T / 2 + 6);
        }
        if (c === 'C') {
          ctx.fillStyle = '#5a4a2a';
          ctx.fillRect(sx, sy, T, T);
          ctx.strokeStyle = P.gold;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + 8, sy + 6); ctx.lineTo(sx + 20, sy + 20); ctx.lineTo(sx + 12, sy + 34);
          ctx.moveTo(sx + 28, sy + 8); ctx.lineTo(sx + 18, sy + 22);
          ctx.stroke();
          ctx.fillStyle = P.gold;
          ctx.font = 'bold 13px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('E: −15', sx + T / 2, sy + T - 4);
        }
        if (m.oneWay && m.oneWay.x === gx && m.oneWay.y === gy) {
          ctx.fillStyle = 'rgba(255,209,102,0.25)';
          ctx.fillRect(sx, sy, T, T);
          ctx.fillStyle = P.gold;
          ctx.font = 'bold 20px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('→', sx + T / 2, sy + T / 2 + 7);
        }
      }
    }
    // Planted flares glow on the floor.
    for (var i = 0; i < state.flares.length; i++) {
      var f = state.flares[i];
      var fx = f.px - cam.x, fy = f.py - cam.y;
      var g = ctx.createRadialGradient(fx, fy, 2, fx, fy, 46);
      g.addColorStop(0, 'rgba(255,179,71,0.8)');
      g.addColorStop(1, 'rgba(255,179,71,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fx, fy, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(fx, fy, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Pebble anchor glows cyan.
    if (state.pebbleAnchor) {
      var ax = (state.pebbleAnchor.gx + 0.5) * T - cam.x;
      var ay = (state.pebbleAnchor.gy + 0.5) * T - cam.y;
      ctx.fillStyle = P.cyan;
      ctx.beginPath(); ctx.arc(ax, ay, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ax, ay, 12, 0, Math.PI * 2); ctx.stroke();
    }
  };

  // Oil flasks and the brass key.
  LL.drawPickups = function (ctx, state) {
    var m = state.maze, cam = state.cam, T = C.tile;
    for (var i = 0; i < m.oils.length; i++) {
      var o = m.oils[i];
      if (o.taken) continue;
      var ox = (o.x + 0.5) * T - cam.x, oy = (o.y + 0.5) * T - cam.y;
      ctx.fillStyle = '#ffb347';
      ctx.fillRect(ox - 5, oy - 9, 10, 18);
      ctx.fillStyle = '#7a4a12';
      ctx.fillRect(ox - 5, oy - 12, 10, 4);
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(ox - 2, oy - 5, 4, 8);
    }
    if (m.keyCell && !m.keyCell.taken) {
      var kx = (m.keyCell.x + 0.5) * T - cam.x, ky = (m.keyCell.y + 0.5) * T - cam.y;
      ctx.strokeStyle = C.palette.gold;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(kx - 4, ky, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(kx + 2, ky); ctx.lineTo(kx + 12, ky); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(kx + 8, ky); ctx.lineTo(kx + 8, ky + 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(kx + 12, ky); ctx.lineTo(kx + 12, ky + 5); ctx.stroke();
    }
    // Ember caches: a gold-red ember glowing in a dead end, pulsing on
    // in-game time so the frame is identical every render.
    if (m.caches) {
      for (var ci = 0; ci < m.caches.length; ci++) {
        var ca = m.caches[ci];
        if (ca.taken) continue;
        var cx = (ca.x + 0.5) * T - cam.x, cy = (ca.y + 0.5) * T - cam.y;
        var pulse = 1 + 0.15 * Math.sin(state.timeMs / 240);
        var cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26 * pulse);
        cg.addColorStop(0, 'rgba(255,209,102,0.55)');
        cg.addColorStop(1, 'rgba(255,209,102,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(cx, cy, 26 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-6, -6, 12, 12);
        ctx.fillStyle = '#ff4d5e';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }
  };

  // The player: a small archivist with a warm lantern.
  // Squash & stretch: stretch along the move while stepping, squash on
  // landing, easing back to exactly scale 1 at rest.
  LL.drawPlayer = function (ctx, state) {
    var P = C.palette;
    var px = state.player.px - state.cam.x, py = state.player.py - state.cam.y;
    var p = state.player;
    var horizontal = p.dir === 'E' || p.dir === 'W';
    var sx = 1, sy = 1;
    if (p.moveT < 1) {
      var stretch = 1 + 0.15 * (1 - p.moveT);
      if (horizontal) { sx = stretch; sy = 1 / Math.sqrt(stretch); }
      else { sy = stretch; sx = 1 / Math.sqrt(stretch); }
    } else if (p.landT != null && p.landT < 0.2) {
      var k = LL.easeOutCubic(p.landT / 0.2);
      var sq = 0.82 + 0.18 * k;   // 0.82 -> 1
      var sq2 = 1.18 - 0.18 * k;  // 1.18 -> 1
      if (horizontal) { sx = sq; sy = sq2; } else { sx = sq2; sy = sq; }
    }
    ctx.save();
    ctx.translate(px, py);
    // Lantern halo under the darkness layer (drawn first, mask cuts it).
    // Unscaled: the light does not squash with the body. It pulses with
    // the same wick flicker as the vision radius, so the two agree.
    var haloA = 0.5 * LL.wickFlicker(state, state.timeMs);
    haloA = Math.max(0.3, Math.min(0.65, haloA));
    var g = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
    g.addColorStop(0, 'rgba(255,179,71,' + haloA + ')');
    g.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.fill();
    ctx.scale(sx, sy);
    // Body: hooded archivist, amber-ringed so the player reads at a glance.
    ctx.strokeStyle = P.amber;
    ctx.lineWidth = 3;
    ctx.fillStyle = '#3d2f5b';
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5b4a8a';
    ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.fill();
    // Lantern held out in the facing direction.
    var lx = p.dir === 'W' ? -16 : p.dir === 'E' ? 16 : 0;
    var ly = p.dir === 'N' ? -16 : p.dir === 'S' ? 16 : 0;
    ctx.fillStyle = P.amber;
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // Shared end-of-maze panel: sits on the side AWAY from the player,
  // the game stays visible behind it — never a modal that covers the maze.
  function sidePanel(ctx, state, title, lines, hint) {
    var P = C.palette;
    var playerScreenX = state.player.px - state.cam.x;
    var x = playerScreenX > C.canvasWidth / 2 ? 40 : 860;
    var y = 150, w = 380, h = 150 + lines.length * 34;
    ctx.save();
    ctx.fillStyle = 'rgba(16,13,28,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = P.cyan;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = P.cyan;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText(title, x + 22, y + 44);
    ctx.fillStyle = P.text;
    ctx.font = '20px Georgia, serif';
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 22, y + 84 + i * 34);
    }
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(hint, x + 22, y + h - 20);
    ctx.restore();
  }

  LL.drawMazeDone = function (ctx, state) {
    var best = state.bestMs > 0 ? LL.formatTime(state.bestMs) : '—';
    sidePanel(ctx, state, 'MAZE ' + state.mazeNumber + ' CHARTED', [
      'Time: ' + LL.formatTime(state.elapsedMs),
      'Steps: ' + state.stats.steps,
      'Ledger: ' + Math.round(LL.ledgerCoverage(state) * 100) + '% charted',
      'Wick left: ' + Math.round(state.fuel) + '%',
      'Best full run: ' + best
    ], 'Press ENTER for the next maze');
  };

  LL.drawRunDone = function (ctx, state) {
    var P = C.palette;
    var best = state.bestMs > 0 ? LL.formatTime(state.bestMs) : '—';
    // Wider panel than the maze panel: per-maze times in a 3-column grid,
    // tool totals, and a NEW BEST badge when this run beat the saved best.
    // It sits on the side AWAY from the player; the maze stays visible.
    var playerScreenX = state.player.px - state.cam.x;
    var x = playerScreenX > C.canvasWidth / 2 ? 40 : 700;
    var y = 120, w = 540, h = 430;
    ctx.save();
    ctx.fillStyle = 'rgba(16,13,28,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = P.cyan;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = P.cyan;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('THE ARCHIVE IS YOURS', x + 22, y + 44);
    // The badge gets its own line: the title is too long to share the row.
    var off = 0;
    if (state.newBest) {
      ctx.fillStyle = P.gold;
      ctx.font = 'bold 20px Georgia, serif';
      ctx.fillText('★ NEW BEST RUN! ★', x + 22, y + 74);
      off = 28;
    }
    ctx.fillStyle = P.text;
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Total time: ' + LL.formatTime(state.stats.totalMs) + '   Best: ' + best, x + 22, y + 82 + off);
    ctx.fillText('Steps: ' + state.stats.steps + '   Dead ends: ' + state.stats.deadEnds, x + 22, y + 112 + off);
    ctx.fillText('Flares: ' + state.stats.flaresUsed + '   Teleports: ' + state.stats.teleports +
      '   Shortcuts: ' + state.stats.shortcuts, x + 22, y + 142 + off);
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('MAZE TIMES', x + 22, y + 180 + off);
    ctx.fillStyle = P.text;
    ctx.font = '18px "Courier New", monospace';
    for (var i = 0; i < C.totalMazes; i++) {
      var col = i % 3, row = Math.floor(i / 3);
      var t = state.stats.mazeTimes[i] != null ? LL.formatTime(state.stats.mazeTimes[i]) : '--:--';
      ctx.fillText('M' + (i + 1) + '  ' + t, x + 22 + col * 170, y + 212 + row * 30 + off);
    }
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('Press ENTER to run it again', x + 22, y + h - 20);
    ctx.restore();
  };

  LL.drawWickOut = function (ctx, state) {
    sidePanel(ctx, state, 'THE WICK DIES', [
      'Maze ' + state.mazeNumber + ' of ' + C.totalMazes,
      'Time: ' + LL.formatTime(state.elapsedMs),
      'Steps: ' + state.stats.steps,
      'The ledger keeps what you charted.'
    ], 'Press ENTER to try again');
  };

  LL.drawPause = function (ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(11,10,18,0.55)';
    ctx.fillRect(0, C.hudHeight, C.canvasWidth, C.canvasHeight - C.hudHeight);
    ctx.fillStyle = C.palette.text;
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', C.canvasWidth / 2, 300);
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Press P to keep exploring', C.canvasWidth / 2, 340);
    // Accessibility toggles (S cycles shake, F toggles reduce flashing).
    var shakeLabel = state.settings.shake >= 1 ? '100%' :
      state.settings.shake >= 0.5 ? '50%' : 'OFF';
    ctx.fillStyle = C.palette.amber;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('S — screen shake: ' + shakeLabel + '    F — reduce flashing: ' +
      (state.settings.reduceFlash ? 'ON' : 'OFF'), C.canvasWidth / 2, 400);
    ctx.fillStyle = C.palette.textDim;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('WASD / arrows move · F flare · Q pebble · E use', C.canvasWidth / 2, 440);
    ctx.restore();
  };

  // Onboarding hint band: parchment text under the toast, fades on its own.
  LL.drawHint = function (ctx, state) {
    if (!state.hint || state.hint.t <= 0 || state.mode !== 'play') return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.hint.t);
    ctx.font = 'italic 18px Georgia, serif';
    var w = ctx.measureText(state.hint.text).width + 28;
    ctx.fillStyle = 'rgba(242,231,201,0.92)';
    ctx.fillRect((C.canvasWidth - w) / 2, C.hudHeight + 52, w, 32);
    ctx.fillStyle = '#3a2f1a';
    ctx.textAlign = 'center';
    ctx.fillText(state.hint.text, C.canvasWidth / 2, C.hudHeight + 75);
    ctx.restore();
  };

  LL.drawTitle = function (ctx, state) {
    var P = C.palette;
    ctx.save();
    ctx.fillStyle = P.paper;
    ctx.fillRect(0, 0, C.canvasWidth, C.canvasHeight);
    // Decorative maze bars along the bottom, clear of the text above.
    ctx.fillStyle = P.inkWall;
    for (var i = 0; i < 9; i++) {
      ctx.fillRect(60 + i * 132, 590, 18, 80 + ((i * 37) % 50));
    }
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('LANTERN & LEDGER', C.canvasWidth / 2, 170);
    ctx.fillStyle = P.cyan;
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText('your lantern burns down; your ledger remembers every corridor', C.canvasWidth / 2, 215);
    ctx.fillStyle = P.text;
    ctx.font = '20px Georgia, serif';
    var lines = [
      'Explore 9 mazes of the archive. Your lantern lights only a little —',
      'and its wick burns down as you walk. Dead ends cost wick.',
      'Every corridor you walk is inked into your ledger map.',
      'Flares mark routes · pebbles teleport you back · keys open doors ·',
      'cracked walls can be bought open with wick. Reach the cyan gate.'
    ];
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], C.canvasWidth / 2, 280 + i * 30);
    }
    ctx.fillStyle = P.amber;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('WASD / arrows to move · F flare · Q pebble · E use · P pause', C.canvasWidth / 2, 470 - 8);
    ctx.fillStyle = P.text;
    ctx.font = 'bold 26px Georgia, serif';
    var blink = 0.6 + 0.4 * Math.sin(state.timeMs / 300);
    ctx.globalAlpha = blink;
    ctx.fillText('Press ENTER to begin', C.canvasWidth / 2, 520);
    ctx.globalAlpha = 1;
    ctx.restore();
  };
})();
