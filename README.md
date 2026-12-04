[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sunqincang/space-exploration-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sunqincang/space-exploration-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starlight Prospector

A complete, original space exploration game for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network, no build step, no libraries.

## The game

You are the pilot of the survey ship *Prospector*, working the unmapped Kestrel Reach. Six worlds are worth reaching — the volcanic foundries of **Emberfall**, the frozen oceans of **Frostmere**, the living seas of **Thalassa**, the ringed gas giant **Zephyra**, the crystal reefs of **Cindra** and the dust storms of **Veskar** — each holding a resource the sector needs. Survey every world, mine its riches, dodge asteroids and solar flares, and haul **120 units** home to Hearthgate Station to bank **240 credits** and complete the mission. Run out of fuel or hull between worlds and the expedition is lost.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder: `node serve.ts`, then open http://localhost:8080).

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Thrust (burns fuel) |
| Click a world | Autopilot flies you there |
| Click empty space | Set a course for that point |
| E | Survey a new world, then mine it (when close) |
| Space | Brake |
| P | Pause |
| H | Help |
| M | Mute |
| R | Restart |

Dock at Hearthgate Station (the blue ringed station) to refuel and sell cargo. Shelter near a world when a solar flare is warned. Beware the sun — its heat cooks the hull.

## Files

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (`config`, `random`, `world`, `render`, `input`, `audio`, `shots`, `main`). No external assets; sounds are synthesised with WebAudio.
- `screenshots/` — three real renders of the game (title, mid-game, mission complete), staged deterministically with `?shot=start|play|end&seed=1`.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
