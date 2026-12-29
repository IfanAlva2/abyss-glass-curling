# Abyss Glass Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

[![rank](https://make.fun/badge/best-curling-game-20261228-2125/IfanAlva2/abyss-glass-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

[![reward](https://make.fun/badge/best-curling-game-20261228-2125/IfanAlva2/abyss-glass-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Curling on a frosted glass-ice sheet suspended over the deep sea.
A great whale circles outside the sheet, the house glows from below,
and every sweep lights a cyan brush trail across the glass. The game is
played in four frames: aim behind the crouching thrower with a chevron
line to the house, sweep from a low camera beside the stone with two
sweepers acting either side, watch the house from above as stones land,
and finish on a win frame with match statistics. A top-down sheet
minimap, stone-speed gauge and 0-12 m distance bar stay on screen, and
the abyss guide calls each phase.

## Play

Open `game/index.html` in a desktop browser. No network, no build step.

- **Mouse** — place the broom target (aim line fades halfway: read the break)
- **A / D** — curl left / right; the stone handle turns with your choice
- **Hold + release SPACE or mouse** — weight gauge with Guard / Draw /
  Takeout zones; a ◆ marks the suggested weight for the called shot
- **Hold SPACE / mouse, or click / T to toggle sweep** — straighter and
  farther, cyan trail lit, limited sweep energy
- **A / D while the stone slides** — shift the sweeping camera
- **Z** — zoom the sheet minimap
- **V** — mute / unmute procedural sound (sweep hiss, stone clack, score chime)
- **1 / 2 / 3** — call Draw / Guard / Takeout (preset aim + weight)
- **C** — challenge mode · **M** — match · **R** retry · **N** next challenge

## The game

- 4-end match against an AI skip (Rookie / Club / Skip), 8 stones per
  team per end, hammer passes to the team that did not score
- Real curling rules: only the shot-rock team scores, free-guard zone
  and no-tick protection for the first five stones, hog-line removal
- Physics: curl that breaks late as the stone slows, sweeping that
  straightens and carries, momentum-transfer takeouts, freezes, raises
- The AI skip searches simulated deliveries and calls Draw / Guard /
  Takeout / Freeze from the state of the house, hammer and score
- 6 one-shot challenges on the same sheet: button draw, guard, takeout,
  freeze, double takeout, hammer steal
- Ice changes every end — standard, keen, heavy, swingy — shown on the
  scoreboard; the house glow flares when an end finishes

Logic lives in `game/curling.js` (shared with the Node tests in
`tests/curling.test.js`); rendering and input in `game/index.html`.
