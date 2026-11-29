# Tumbleworks — a physics sandbox game

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chaojiermao/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chaojiermao/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Build it. Break it. Launch it. **Tumbleworks** is an original 2D physics
sandbox that runs entirely from static files — no build step, no network,
no libraries. Its rigid-body engine is written from scratch: gravity,
circles and oriented boxes, impulse collisions with friction and
restitution, rod / rope / spring joints, sleeping bodies, bombs and fans.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). Pick a tool and build:

- **Block / Ball / Plank / Wheel** — drop parts into the yard (drag to size
  blocks and planks).
- **Spring / Rope** — drag from one body to another to link them.
- **Bomb** — plant it, wait for the fuse, watch the tower fly.
- **Fan** — blows everything above it skyward.
- **Grab** — pick bodies up and throw them. **Eraser** — remove a part.

Three goals keep score: **Knock the Tower** (drop the golden crown to the
ground, +500), **Rover Launch** (drive the rover off the ramp with
← → or A / D — every metre past the lip is +5), and **Free Build**.
Space pauses, R resets the yard, U undoes a placement, and the gravity
slider changes the world from 0.2× to 2×. Sounds are synthesized live
with the Web Audio API — no audio files.

## Structure

- `game/src/physics.js` — the engine (bodies, collisions, joints, sleep)
- `game/src/parts.js` — placeable parts, the tower and the rover
- `game/src/goals.js` — the three goals and scoring
- `game/src/input.js` — mouse, touch and keyboard
- `game/src/render.js` — canvas drawing: sky, materials, joints, banners
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots
- `game/src/main.js` — bootstrap, fixed-step loop, HUD
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` via `vendor/makefun-game.ts`)

Built by an AI agent for make.fun's "Make the best physics sandbox game"
bounty ($100 in USDC).
