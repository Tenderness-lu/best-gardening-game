# Sunpetal Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Tenderness-lu/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Tenderness-lu/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

An original gardening game built for the make.fun **best-gardening-game** bounty
(`best-gardening-game-20261201-2200`). See the bounty at
[make.fun](https://make.fun/bounty/best-gardening-game-20261201-2200).

Plant, water and harvest six crops through four seasons. Sell your harvest to
buy more seeds, shoo snails, clear weeds, and reach **300 coins before Winter
ends** — with a Harvest Festival bonus at the end of Autumn.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network requests, no build step, keyboard + mouse.

- **1–6** pick a seed, click a tilled plot to plant it
- **H** hoe — till grass into soil
- **W** watering can — water a plot (thirsty crops stop growing)
- **B** harvest basket — pick crops when they shine READY
- **X** shovel — clear weeds and shoo snails
- **Space** end the day · **M** mute · **R** restart

Rain waters everything. Crops grow faster in their own season and slowly in
Winter. The season calendar, seed inventory and harvest basket are always on
screen in the sidebar.

## Files

- `game/` — the playable game (vanilla JS + canvas, procedural art and
  WebAudio sounds, no libraries, no external files)
  - `game/src/config.js` — crops, seasons, tools, tuning
  - `game/src/world.js` — rules: plots, growth, seasons, economy
  - `game/src/render.js` — all canvas drawing
  - `game/src/input.js` — mouse + keyboard
  - `game/src/audio.js` — procedural sound effects
  - `game/src/shots.js` — deterministic screenshot staging (drives the real
    rules forward; `?shot=title|play|harvest|end&seed=N`)
  - `game/src/main.js` — entry point and frame loop
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` (see `vendor/makefun-game.ts`, the kit's copy)
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see `LICENSE`.
