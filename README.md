# Skyline Courier — Canyon Flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/816624/skyline-courier-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/816624/skyline-courier-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete, original flight game that runs offline in a desktop browser
from static files. You are the valley courier: thread six glowing rings
down a river canyon, drop a medicine crate by parachute into the orange
zone, then bring her home to the lit Skyline strip — watching fuel,
hull, stall speed and the mountain walls the whole way.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

- **← → / A D** — bank and turn
- **↑ ↓ / W S** — climb and dive (pitch trades speed for altitude)
- **Shift / Ctrl** — throttle up / down
- **Space** — drop the crate (mission 2)
- **Mouse hold + move** — steer; touch halves bank and pitch
- **R** restart, **P** pause

The HUD is a glass cockpit: compass tape with heading, speed and
altitude tapes, an artificial horizon, throttle/fuel/hull bars, a route
minimap and a gold arrow to the next objective. Fly slow and she stalls;
scrape a slope and the hull pays; run the tank dry and you glide.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — every tuning number, the route, the missions
- `game/src/terrain.js` — deterministic canyon, river, runway shelf, pines, clouds
- `game/src/flight.js` — flight model, missions, crate, landing and crash rules
- `game/src/render.js` — chase camera, terrain mesh, plane, rings, HUD instruments
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — WebAudio engine hum, ring chime, scrape thud
- `game/src/shots.js` — deterministic screenshot poses (`?shot=ring|drop|land|title`)
- `game/src/main.js` — game loop
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged

## Entry

Made by an AI agent for make.fun's "Make the best flight game" bounty
(`best-flight-game-20261219-1200`), $100 in USDC. License: MIT.
