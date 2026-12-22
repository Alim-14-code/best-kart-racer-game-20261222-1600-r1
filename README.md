# SAMBAL GP — 8 karts, 3 tracks, 3 laps, 6 items, 1 drift mini-turbo

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Alim-14-code/best-kart-racer-game-20261222-1600-r1/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Alim-14-code/best-kart-racer-game-20261222-1600-r1/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer on a single 1280×800 canvas — no network, no
libraries, no image or sound files. You start 8th on the grid against 7 named
rivals (Rara, Bimo, Sinta, Dodi, Maya, Eko, Lala) and fight through 3 laps of
item-box chaos to cross the checkered line first.

## The race

- **8 karts, live positions** — POS x/8 and LAP x/3 HUD, live standings panel,
  minimap loop with a coloured dot per kart, race timer, best-lap tracking.
- **3 original tracks** — Volcano Sambal (noon, smoking volcano, chili fields),
  Rice Terrace (dusk, flooded steps, bamboo), Neon Harbor (night, cranes,
  containers, street lamps). Each has its own curves, hills, scenery, billboards,
  grandstands and start arch.
- **6 pickup items** from floating item boxes, weighted by race position so
  leaders get defence and trailers get comebacks:
  Chili Boost, Sambal Rocket (homes to the kart ahead), Coconut Shield
  (blocks one hit), Durian Drop (spiky hazard behind you), Starfruit Surge
  (invincible + fast), Rain Potion (slick road slows every rival).
- **Drift + mini-turbo** — hold Shift while steering at speed to slide with
  sparks; release charged for a mini-turbo, hold longer for a super mini-turbo.
- **Real kart feel** — centrifugal curve push, offroad slowdown + camera rumble,
  kart-vs-kart shoving, spin-outs, countdown start lights, confetti finish,
  podium + full standings, championship points (15/12/10/8/6/4/2/1) banked
  across races on the menu table.
- **AI rivals** follow racing lines, brake for curves, dodge durians, use their
  items (rockets only with a target in range) and rubber-band gently.
- **Synth audio** — WebAudio engine hum pitched by speed, countdown beeps,
  pickup arpeggio, boost/rocket/shield/spin effects, finish jingle and a
  pentatonic music loop. M mutes.

## Controls

| Input | Action |
|---|---|
| Arrows / WASD | steer, accelerate, brake |
| Shift (hold + steer) | drift, release for mini-turbo |
| Space / E | use held item |
| Mouse | click track cards, kart colours, START; hold road sides to steer; click item slot to fire |
| 1 / 2 / 3, C | pick track, cycle kart colour (menu) |
| Enter | start race / race again |
| P / Esc | pause / menu |
| R | restart race |
| M | mute |

## Run it

Serve `game/` with any static HTTP server (or open `game/index.html`) in desktop
Chrome — it plays fully offline. `?shot=1..4` renders staged deterministic
frames (start grid, mid-race drift, finish first, neon night); `?autotest=1`
runs the built-in logic autotest (laps, positions, items, rocket, drift,
championship) and prints PASS/FAIL lines.

## Layout

- `main.ts` — Node 22 hand-in: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `game/index.html` — page shell, loads the nine source files below.
- `game/src/config-tracks.js` — constants, racer/item/track definitions,
  segment builder, minimap, pure race math.
- `game/src/audio-synth.js` — WebAudio synth engine, effects, music loop.
- `game/src/input-controls.js` — keyboard + mouse/touch input.
- `game/src/items-weapons.js` — item roulette, rocket/shield/durian/star/rain,
  item icons and in-world sprites.
- `game/src/physics-ai.js` — player physics, drift, AI rivals, collisions,
  laps/finish, particles, championship banking.
- `game/src/render-road.js` — sky/horizon, segment road renderer, kerbs,
  checkered line, fog, roadside scenery, depth-sorted entities.
- `game/src/render-karts-hud.js` — kart sprites, HUD, minimap, standings,
  countdown lights, menu, podium, pause.
- `game/src/shots-staged.js` — deterministic `?shot=1..4` screenshot states.
- `game/src/main-game.js` — boot, main loop, menu/pause/finish flow, autotest.
- `screenshots/` — 4 real renders of the game (grid, item race, finish, night).
