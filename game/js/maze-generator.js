// maze-generator.js — seeded maze construction (recursive backtracker +
// extra loops) and the placement of everything the player can find.
// Deterministic: the same seed always builds the same maze.
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});

  // Small deterministic RNG (mulberry32). No Math.random anywhere in the game.
  LL.mulberry32 = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Build a maze. Returns an object with a char grid ('#' wall, '.' floor)
  // plus the interesting cells. cols/rows are in cells; the char grid is
  // (2*cols+1) x (2*rows+1).
  LL.generateMaze = function (opts) {
    var cols = opts.cols, rows = opts.rows, seed = opts.seed;
    var extraLoops = opts.extraLoops || 0;
    var rnd = LL.mulberry32(seed);
    var W = 2 * cols + 1, H = 2 * rows + 1;
    var grid = [];
    var y, x;
    for (y = 0; y < H; y++) { grid.push(new Array(W).fill('#')); }

    // Recursive backtracker over cell coordinates.
    var visited = [];
    for (y = 0; y < rows; y++) { visited.push(new Array(cols).fill(false)); }
    var stack = [[0, 0]];
    visited[0][0] = true;
    grid[1][1] = '.';
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (stack.length) {
      var top = stack[stack.length - 1];
      var cx = top[0], cy = top[1];
      var options = [];
      for (var d = 0; d < 4; d++) {
        var nx = cx + dirs[d][0], ny = cy + dirs[d][1];
        if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[ny][nx]) {
          options.push([nx, ny, dirs[d]]);
        }
      }
      if (!options.length) { stack.pop(); continue; }
      var pick = options[Math.floor(rnd() * options.length)];
      var px = pick[0], py = pick[1], pd = pick[2];
      visited[py][px] = true;
      grid[2 * cy + 1 + pd[1]][2 * cx + 1 + pd[0]] = '.';
      grid[2 * py + 1][2 * px + 1] = '.';
      stack.push([px, py]);
    }

    // Extra loops: knock out a few interior walls so the maze has
    // alternate routes (and so tools can genuinely change the route).
    var loopsMade = 0, guard = 0;
    while (loopsMade < extraLoops && guard++ < 400) {
      var wx = 1 + Math.floor(rnd() * (W - 2));
      var wy = 1 + Math.floor(rnd() * (H - 2));
      if (grid[wy][wx] !== '#') continue;
      var horiz = (grid[wy][wx - 1] === '.' && grid[wy][wx + 1] === '.');
      var vert = (grid[wy - 1][wx] === '.' && grid[wy + 1][wx] === '.');
      if (horiz !== vert) { grid[wy][wx] = '.'; loopsMade++; }
    }

    function cellToChar(cx, cy) { return { x: 2 * cx + 1, y: 2 * cy + 1 }; }
    function isFloor(cx, cy) {
      return cx >= 0 && cx < cols && cy >= 0 && cy < rows;
    }

    // Farthest cell from the start (BFS over cells) becomes the exit.
    var dist = LL.bfsDistances(grid, cols, rows, 0, 0);
    var exitCell = { x: 0, y: 0 }, best = -1;
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      if (dist[y][x] > best) { best = dist[y][x]; exitCell = { x: x, y: y }; }
    }
    var exitChar = cellToChar(exitCell.x, exitCell.y);

    // Oil flasks: placed on the solution path and in side branches.
    var path = LL.bfsPath(grid, cols, rows, 0, 0, exitCell.x, exitCell.y);
    var oils = [];
    for (var i = 0; i < path.length; i++) {
      if (i > 4 && i % 7 === 3) {
        var c = cellToChar(path[i].x, path[i].y);
        oils.push({ x: c.x, y: c.y, cellX: path[i].x, cellY: path[i].y, taken: false });
      }
    }

    // Locked door: sits on the solution path, needs a key hidden off-path.
    var door = null, keyCell = null;
    if (opts.hasLockedDoor && path.length > 12) {
      var doorStep = path[Math.floor(path.length * 0.55)];
      var prev = path[Math.floor(path.length * 0.55) - 1];
      door = {
        cellX: doorStep.x, cellY: doorStep.y,
        wallX: prev.x + doorStep.x + 1, wallY: prev.y + doorStep.y + 1,
        open: false
      };
      grid[door.wallY][door.wallX] = 'D';
      // Key: farthest floor cell reachable WITHOUT opening the door,
      // in a side branch — so the key can never be stranded behind
      // the very door it opens (that would soft-lock the maze).
      var closed = LL.bfsDistancesClosed(grid, cols, rows, 0, 0);
      var far = null, farD = -1;
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
        if (!isFloor(x, y)) continue;
        if (closed[y][x] < 0) continue; // unreachable with the door shut
        var onPath = false;
        for (var k = 0; k < path.length; k++) {
          if (path[k].x === x && path[k].y === y) { onPath = true; break; }
        }
        if (onPath) continue;
        var dd = closed[y][x];
        if (dd > farD) { farD = dd; far = { x: x, y: y }; }
      }
      if (!far) {
        // Degenerate maze with no off-path branch: put the key early on
        // the path itself, before the door, so the maze stays solvable.
        far = path[Math.min(2, path.length - 1)];
      }
      {
        var kc = cellToChar(far.x, far.y);
        keyCell = { x: kc.x, y: kc.y, cellX: far.x, cellY: far.y, taken: false };
      }
    }

    // One-way door: sits on a solution step that runs eastward, so the
    // maze stays solvable — it only blocks travelling west through it.
    var oneWay = null;
    if (opts.hasOneWay && path.length > 10) {
      var owStep = -1;
      for (var oi = Math.floor(path.length * 0.3); oi < Math.floor(path.length * 0.6); oi++) {
        if (path[oi + 1].x === path[oi].x + 1 && path[oi + 1].y === path[oi].y) {
          owStep = oi + 1;
          break;
        }
      }
      if (owStep > 0) {
        var ow = path[owStep];
        var oc = cellToChar(ow.x, ow.y);
        oneWay = { x: oc.x, y: oc.y, cellX: ow.x, cellY: ow.y, dir: 'E' };
      }
    }

    // Cracked shortcut wall: pay wick to break through (route-changing tool).
    var shortcut = null;
    if (opts.hasShortcut) {
      var tries = 0;
      while (tries++ < 200) {
        var sx = 1 + Math.floor(rnd() * (W - 2));
        var sy = 1 + Math.floor(rnd() * (H - 2));
        if (grid[sy][sx] !== '#') continue;
        var h = (grid[sy][sx - 1] === '.' && grid[sy][sx + 1] === '.');
        var v = (grid[sy - 1][sx] === '.' && grid[sy + 1][sx] === '.');
        if (h === v) continue;
        shortcut = { x: sx, y: sy, broken: false };
        grid[sy][sx] = 'C';
        break;
      }
    }

    // Ember caches: a small refund hidden in some dead ends (maze 2+),
    // so a wrong turn can still pay. Dead ends are never on the solution
    // path, so caches never block the route. Deterministic: picked from
    // the seeded rng, so the same seed always hides them in the same cells.
    var caches = [];
    var mn = opts.mazeNumber || 1;
    if (mn >= 2) {
      var deadCells = [];
      for (var cy = 1; cy < H - 1; cy++) {
        for (var cx = 1; cx < W - 1; cx++) {
          if (grid[cy][cx] !== '.') continue;
          if (cx === exitChar.x && cy === exitChar.y) continue;
          if (cx === 1 && cy === 1) continue; // the start is not a dead end to loot
          if (keyCell && cx === keyCell.x && cy === keyCell.y) continue;
          // Same definition the game uses for the dead-end cost (exactly
          // one walkable neighbour), so a cache always sits in a real dead end.
          if (LL.isDeadEnd({ grid: grid, W: W, H: H, door: door }, cx, cy)) {
            deadCells.push({ x: cx, y: cy });
          }
        }
      }
      // Seeded shuffle, then take 1 cache (mazes 2-4) or 2 (mazes 5+).
      for (var si = deadCells.length - 1; si > 0; si--) {
        var sj = Math.floor(rnd() * (si + 1));
        var tmp = deadCells[si]; deadCells[si] = deadCells[sj]; deadCells[sj] = tmp;
      }
      var want = mn >= 5 ? 2 : 1;
      for (var ci = 0; ci < want && ci < deadCells.length; ci++) {
        caches.push({ x: deadCells[ci].x, y: deadCells[ci].y, taken: false });
      }
    }

    return {
      cols: cols, rows: rows, W: W, H: H, grid: grid, seed: seed,
      name: opts.name || '',
      start: { x: 1, y: 1, cellX: 0, cellY: 0 },
      exit: { x: exitChar.x, y: exitChar.y, cellX: exitCell.x, cellY: exitCell.y },
      oils: oils, door: door, keyCell: keyCell, oneWay: oneWay, shortcut: shortcut,
      caches: caches,
      solutionLength: path.length
    };
  };

  // BFS distances over cells from (sx, sy). -1 = unreachable.
  LL.bfsDistances = function (grid, cols, rows, sx, sy) {
    var dist = [];
    for (var y = 0; y < rows; y++) dist.push(new Array(cols).fill(-1));
    var q = [[sx, sy]];
    dist[sy][sx] = 0;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length) {
      var cur = q.shift();
      for (var d = 0; d < 4; d++) {
        var nx = cur[0] + dirs[d][0], ny = cur[1] + dirs[d][1];
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        if (dist[ny][nx] !== -1) continue;
        var wx = cur[0] + nx + 1, wy = cur[1] + ny + 1;
        if (grid[wy][wx] === '#') continue;
        dist[ny][nx] = dist[cur[1]][cur[0]] + 1;
        q.push([nx, ny]);
      }
    }
    return dist;
  };

  // BFS distances with locked doors ('D') and cracked walls ('C') treated
  // as walls: what the player can reach before opening anything.
  LL.bfsDistancesClosed = function (grid, cols, rows, sx, sy) {
    var dist = [];
    for (var y = 0; y < rows; y++) dist.push(new Array(cols).fill(-1));
    var q = [[sx, sy]];
    dist[sy][sx] = 0;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length) {
      var cur = q.shift();
      for (var d = 0; d < 4; d++) {
        var nx = cur[0] + dirs[d][0], ny = cur[1] + dirs[d][1];
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        if (dist[ny][nx] !== -1) continue;
        var wx = cur[0] + nx + 1, wy = cur[1] + ny + 1;
        if (grid[wy][wx] !== '.') continue;
        dist[ny][nx] = dist[cur[1]][cur[0]] + 1;
        q.push([nx, ny]);
      }
    }
    return dist;
  };

  // BFS path of cells from start to goal.
  LL.bfsPath = function (grid, cols, rows, sx, sy, gx, gy) {
    var prev = [];
    for (var y = 0; y < rows; y++) prev.push(new Array(cols).fill(null));
    var q = [[sx, sy]];
    prev[sy][sx] = [-1, -1];
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length) {
      var cur = q.shift();
      if (cur[0] === gx && cur[1] === gy) break;
      for (var d = 0; d < 4; d++) {
        var nx = cur[0] + dirs[d][0], ny = cur[1] + dirs[d][1];
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
        if (prev[ny][nx] !== null) continue;
        var wx = cur[0] + nx + 1, wy = cur[1] + ny + 1;
        if (grid[wy][wx] === '#') continue;
        prev[ny][nx] = cur;
        q.push([nx, ny]);
      }
    }
    var path = [], at = [gx, gy];
    while (at && at[0] !== -1) { path.unshift({ x: at[0], y: at[1] }); at = prev[at[1]][at[0]]; }
    return path;
  };

  // Is the char cell (gx, gy) walkable right now? Doors and shortcuts
  // count as walls until opened/broken.
  LL.isWalkable = function (maze, gx, gy) {
    if (gx < 0 || gy < 0 || gx >= maze.W || gy >= maze.H) return false;
    var c = maze.grid[gy][gx];
    if (c === '.' || c === 'D' && maze.door && maze.door.open) return true;
    return false;
  };

  // Count dead-end floor cells (exactly one walkable neighbour).
  LL.isDeadEnd = function (maze, gx, gy) {
    if (maze.grid[gy][gx] !== '.') return false;
    var n = 0;
    if (LL.isWalkable(maze, gx + 1, gy)) n++;
    if (LL.isWalkable(maze, gx - 1, gy)) n++;
    if (LL.isWalkable(maze, gx, gy + 1)) n++;
    if (LL.isWalkable(maze, gx, gy - 1)) n++;
    return n === 1;
  };
})();
