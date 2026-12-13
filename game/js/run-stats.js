// run-stats.js — the run's numbers: steps, dead ends, per-maze times,
// and the best run remembered across sessions (localStorage, guarded).
(function () {
  'use strict';
  var LL = window.LL || (window.LL = {});
  var BEST_KEY = 'lantern-ledger-best';

  LL.newStats = function () {
    return {
      steps: 0,
      deadEnds: 0,
      flaresUsed: 0,
      teleports: 0,
      shortcuts: 0,
      mazeTimes: [],      // ms per finished maze
      totalMs: 0
    };
  };

  // Best total time for a full 9-maze run, in ms. 0 = no completed run yet.
  LL.loadBest = function () {
    try {
      var v = window.localStorage.getItem(BEST_KEY);
      return v ? parseInt(v, 10) || 0 : 0;
    } catch (e) { return 0; }
  };

  LL.saveBest = function (totalMs) {
    var prev = LL.loadBest();
    if (prev > 0 && prev <= totalMs) return prev;
    try { window.localStorage.setItem(BEST_KEY, String(totalMs)); } catch (e) { /* ignore */ }
    return totalMs;
  };

  // Called when a maze is finished: record the time, return the new best.
  LL.recordMazeFinish = function (state) {
    state.stats.mazeTimes.push(state.elapsedMs);
    state.stats.totalMs += state.elapsedMs;
    if (state.mazeNumber >= LL.CONFIG.totalMazes) {
      return LL.saveBest(state.stats.totalMs);
    }
    return LL.loadBest();
  };
})();
