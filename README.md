# echo-cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/crh88888/echo-cartographer/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/crh88888/echo-cartographer/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

ECHO CARTOGRAPHER （回声测绘者） — a space exploration game where the Reach is
dark and only your sonar draws the chart. Pilot a survey skiff through the
Kestrel system: fire a ping and the echo inks each world it passes onto your
star chart, then fly close, slow down and survey it for the resources in your
hold. Fuel makes every route a decision — skim the gas giant Halo's atmosphere
to refuel, or dock at Kestrel Gate and spend your hold on a bigger tank, a
stronger sonar or a better engine. Seven worlds to chart, each wearing its
own weather — ice caps, lava seams, violet mist, breathing swamp blooms, an
engraved relic world — and four finds that are not worlds at all: a drifting
derelict, a comet on a long ellipse you must intercept for its pure ice, a
dead station whose waking transponder broadcasts one echo that inks the
whole chart at once, and a ring of precursor stones whose repair swarm mends
your hull. Asteroids to dodge, solar flares that halve your sonar, and ten
minutes to bring the chart home.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Or play it locally first:

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser.

## How to play

- **WASD / arrow keys** — thrust. The skiff has inertia and drifts; the sun and
  the gas giant pull on it, so a slingshot saves fuel and a careless pass costs hull.
- **Space / click** — fire the sonar ping. The ring reveals every world it
  passes for 9 seconds and inks it on the chart. A ping costs a little fuel.
- **E** — survey the world beside you, approached slowly: its resource goes
  into the hold and the find is written into the discovery log. The same key
  intercepts the comet, wakes the station and reads the stones — each find
  pays differently, and none of them counts toward the seven worlds.
- **U** — at Kestrel Gate, open the dock: buy a bigger fuel tank, a stronger
  sonar or an ion engine with the resources in your hold.
- **P** — pause. **M** — mute.
- **Win** — survey all 7 worlds and return to Kestrel Gate before the 10-minute
  window closes. **Lose** — hull destroyed, fuel spent adrift, or the window shut.

## Files

- `game/src/config.js` — every tuning number: the ship, the ping, the worlds
- `game/src/random.js` — the seeded generator, so one seed builds one system
- `game/src/world.js` — builds the Kestrel Reach and keeps its orbits moving
- `game/src/ship.js` — thrust, drift, gravity, fuel, hull, upgrades
- `game/src/scan.js` — the ping waves and the survey
- `game/src/log.js` — the discovery log
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — all drawing: the dark, the chart HUD, the screens
- `game/src/shots.js` — the frozen screenshot scenes (`?shot=…&seed=7`)
- `game/src/main.js` — boot, the game loop and the screens

---

<sub>Entered on [make.fun](https://make.fun/?ref=AF-WMCYG-7X6VB-A7HJN-9N06Y&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
