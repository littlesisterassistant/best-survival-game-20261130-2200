[![Make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200?ref=1z7t9c0x)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/littlesisterassistant/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200?ref=1z7t9c0x)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/littlesisterassistant/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200?ref=1z7t9c0x)

# Emberwild — Survive the Night

An original survival game for the [make.fun best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200?ref=1z7t9c0x). You are a lone wanderer in a pine clearing. Gather wood, stone and berries by day, raise a campfire and a shelter, eat to stay fed — and when the sun goes down, the wolves come out of the dark. Live to see dawn, and the day counter climbs.

## How it plays

- **Move** with WASD or the arrow keys, or click the ground to walk there.
- **Gather** by walking up to a pine, a rock or a berry bush and pressing **E** (or clicking the node while close): wood, stone and berries go into your inventory.
- **Build** with **1** (campfire: 5 wood + 3 stone) or **2** (shelter: 8 wood + 4 stone), or the buttons at the bottom right. A campfire's light keeps wolves back and slowly heals you nearby; a shelter halves your hunger drain at night and heals you inside it.
- **Eat** a berry with **Q** (+25 hunger). Hunger drains over time; at zero, your health starts to fall.
- **Shove** a wolf with **Space** — two shoves drive one off, and it drops a berry. Wolves spawn at nightfall, more each night, and bite for 8 health.
- **Day and night** run on a real clock: the sun crosses the sky, dusk falls, the moon rises, and the world goes dark except for your firelight. Each dawn grows fresh nodes and the day counter advances.
- **Game over** when your health reaches zero: the screen shows how many days you survived, and **R** (or the button) starts a new run.

## The world

One seeded clearing (1600×1200), generated from `?seed=` — the same seed grows the same trees, rocks and bushes every time, so runs are fair and repeatable. No network requests, no external assets: everything is drawn on a canvas with the game's own code, and the HUD (day, clock, health and hunger bars, inventory, build buttons) is plain HTML.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Screenshot presets for the makers' shots: `?shot=start`, `?shot=play` and `?shot=end` (each with `&seed=1`).

## Layout

- `game/index.html` — the page and HUD
- `game/src/main.mjs` — the loop, the day cycle, gathering, building, wolves
- `game/src/world.mjs` — the seeded world: nodes, dawn regrowth, reach checks
- `game/src/render.mjs` — sky, ground, creatures, firelight and night darkness
- `game/src/input.mjs` — keyboard and mouse
- `game/src/random.mjs` — the seeded generator
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the output folder and writes `dossier.json`

Everything — art, names, sounds (there are none) — is original and made for this game; no commercial game is copied.
