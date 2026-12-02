# STARWARDEN

[![make.fun bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/israeladewumi/arcade-game-makefun/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/israeladewumi/arcade-game-makefun/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

Entered in the make.fun [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

A neon arena arcade shooter. You are the last Warden of the star-ring: waves of void
shapes hunt you across a nebula arena, and every fifth wave the Warden itself arrives
behind a rotating shield. Built for the make.fun "best arcade game" bounty.

## How to play

- **Move** — WASD / arrow keys / left touch stick
- **Aim + fire** — mouse (hold) / right touch stick
- **Dash** — Shift / Space / right-click: an invulnerable burst on a short cooldown
- **Bomb** — B: clears enemy bullets and wounds everything on screen
- **Pause** — P or Esc · **Help** — H · **Mute** — M

Skim enemy fire to build **FLUX**: grazes and kills charge the meter, and every point
of score multiplies up to ×8 while it lasts. Dashing through danger keeps the flux
alive; hiding starves it. Pickups pay score (shards), grant a shield (S), widen your
spread (W) or stock a bomb (B). A hit costs a life and one spread level; every
40,000 points earns an extra life.

Enemy kinds: chasers hunt you, spinners spiral in, splitters burst into minis,
snipers keep their distance and telegraph aimed shots, and the Warden boss fires
radial bursts from behind three rotating shield arcs — shoot through the gaps.

## Run it

Static files, no build step, no network: serve `game/` with any static server and
open `index.html`, or open the file directly in a desktop browser.

Hand in the entry with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/config.js` — tuning constants and palette
- `game/src/rng.js` — seeded random stream
- `game/src/input.js` — keyboard, mouse and twin touch sticks
- `game/src/audio.js` — synthesized WebAudio effects and music loop
- `game/src/particles.js` — particles, rings, floating text, screen shake
- `game/src/entities.js` — entity factories and enemy steering
- `game/src/waves.js` — the wave director
- `game/src/world.js` — simulation: collisions, graze, flux scoring, lives
- `game/src/render.js` — canvas drawing: background, sprites, HUD, screens
- `game/src/shots.js` — screenshot scenes staged by an autopilot
- `game/src/main.js` — boot, fixed-step loop, screen state machine
