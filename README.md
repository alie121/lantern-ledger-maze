# LANTERN & LEDGER — your lantern burns down; your ledger remembers every corridor

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200) [![rank](https://make.fun/badge/best-maze-game-20261212-1200/alie121/lantern-ledger-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200) [![reward](https://make.fun/badge/best-maze-game-20261212-1200/alie121/lantern-ledger-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze-exploration game built for the [make.fun Best Maze Game bounty](https://make.fun/bounty/best-maze-game-20261212-1200). You are the keeper of a sunken archive, mapping its corridors by lantern light. Your lantern burns down as you walk — every dead end costs wick — but your ledger remembers every corridor you have charted, so no step is ever truly wasted.

## The twist

- **Lantern with burning wick:** a limited vision radius and a fuel timer. Dead ends cost 6 wick (double in maze 8+), so a wrong turn genuinely hurts.
- **Ledger map that fills as you go:** a map overlay inks only the corridors you have explored, with red ticks on dead ends. The map is the memory; the lantern is the moment.
- **Route-changing tools:** plant flares to light a fork, unlock doors with a brass key, spend a teleport pebble, slip through one-way doors, buy cracked walls open with wick.
- **Nine mazes, harder for a reason:** each maze is bigger and more branched than the last, and each introduces a new tool.
- **A marked exit:** a glowing cyan gate shines through the dark as a beacon, with a subtle hint arrow.

## Play

- **Move:** WASD or arrow keys (mouse click-to-move also works).
- **Interact / use tool:** E or Space. **Pause:** P. **Mute:** M. **Restart:** R.
- **Goal:** reach the cyan exit gate before your wick runs out. Each run is timed and counted — time, steps, dead ends, best run.

## Run it locally

Serve `game/` with any static file server and open it in desktop Chrome, for example:

```sh
cd game && python3 -m http.server 8080
```

No network requests, no libraries, no audio files — all art is drawn on a vanilla canvas and all sound is synthesized with the Web Audio API.

## Entry

- Competition: `best-maze-game-20261212-1200` — Make the best maze game ($100, 50 paid places).
- `main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via `buildDossier` from `vendor/makefun-game.ts`.
- Screenshots in `screenshots/` are real renders of the game's own code: mid-run cover, a tool changing the route, the cost of a wrong turn, and a finish that lands.
