# Button & Broom — a four-end curling match

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/harvey500/makefun-button-and-broom/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/harvey500/makefun-button-and-broom/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Bounty: [Make the best curling game on make.fun](https://make.fun/bounty/best-curling-game-20261228-2125)

You skip Amber against Maren of the Ferry Rink over four ends, six stones a
side each end, the hammer throwing last. Call every shot — draw, guard,
takeout or freeze — set the line with the mouse and the weight on a meter
zoned the way a skip calls it, choose the turn, then deliver and sweep:
brushing warms the pebble, so a swept stone runs farther and holds its line
while an unswept one curls late. Stones collide, guards protect what sits
behind them, the hog and back lines remove what they should, the closest
stone scores, blank ends keep the hammer, and a tie after four ends goes to
an extra end. The ice card changes every end, so last end's draw weight is
a hint, not a promise. Maren does not throw from a script: she searches a
few hundred candidate stones through the same physics and plays the resting
position a skip would want, with a human amount of error.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`
in desktop Chrome:

```
cd game && python3 -m http.server 8080
```

Mouse sets the line, wheel or ↑↓ the weight, Z/X the turn, 1–4 calls the
shot, SPACE or click delivers and holding sweeps. P pauses, M mutes, R
starts a new match, H shows help. `?seed=N` replays the same ice and the
same Maren. No network requests; the sheet, stones and sweepers are canvas,
the rumble, clack and broom swish are synthesised with WebAudio.

## Hand in

`main.ts` at the root copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the kit's `buildDossier`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game (`?shot=cover|title|takeout|score`
staged positions in `game/src/shots.js`), taken in headless Chrome at
1280×720.

## Layout

- `game/index.html`, `game/style.css` — the rink stage
- `game/src/config.js` — sheet geometry, teams, ice cards, shot calls
- `game/src/physics.js` — friction, late curl, sweeping, collisions, hog/back-line rules
- `game/src/match.js` — ends, hammer, turn order, house scoring
- `game/src/ai.js` — Maren's candidate search over resting positions
- `game/src/render.js` — top-down sheet, house, brush trail, scoreboard
- `game/src/main.js` — match flow and keyboard/mouse input
- `game/src/audio.js` — synthesised rumble, clack, swish, chime
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged

MIT licensed; see `LICENSE`.
