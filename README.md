# lanternfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/nelsenwiliam/lanternfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/nelsenwiliam/lanternfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Lanternfall** — an original card duel against the Hollow Keeper, built for the
[make.fun "Make the best card game" bounty](https://make.fun/bounty/best-card-game-20261218-0000).

Three lanes, four elements, one readable opponent. Ember burns Thorn, Thorn
drinks Tide, Tide quenches Ember — and Star breaks the cycle with wards, omens
and second dawns. A creature on its matching lane sigil gains +1 power, the
winning element deals +2 damage, and the Keeper's intent line telegraphs
lethal, face damage and heavy turns so every hand is a decision: trade, guard,
heal, or race.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no dependencies, no network: `game/` is plain HTML, CSS and ES
modules with hand-drawn inline SVG card art and synthesised WebAudio sound.

- **Mouse:** click a card, then a glowing lane or target; click a READY
  creature, then its victim (or the Keeper's portrait for face damage).
- **Keys:** `1`–`8` pick a card, `Q`/`W`/`E` choose a lane, `Enter` ends the
  turn, `Esc` cancels.
- Three difficulties (Story / Duel / Nightmare), 22 original cards, spells with
  targeting, Guard / Rush / Ward / Thorns / Surge abilities, fatigue, and a
  Keeper AI that scores every play and attack before choosing.

## Layout

| File | Job |
| --- | --- |
| `game/src/cards.js` | The card library: elements, abilities, deck recipe |
| `game/src/engine.js` | Pure rules engine + the Keeper's AI and intent telegraph |
| `game/src/render.js` | DOM cards, SVG art, table, title / help / end screens |
| `game/src/audio.js` | Synthesised sound effects and music-box loop |
| `game/src/main.js` | Input, turn orchestration, animated Keeper turn |
| `main.ts` | Hands the game in: copies `game/` + `screenshots/`, writes the dossier |
| `test/engine.test.mjs` | Rules invariants + 300 headless AI-vs-AI duels |

```sh
node --test test/engine.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
