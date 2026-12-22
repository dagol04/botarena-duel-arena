# botarena-duel-arena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dagol04/botarena-duel-arena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dagol04/botarena-duel-arena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena is a replayable duel arena for autonomous bots. Two bots fight a
sealed-bid delivery duel: 30 orders (1–5 capacity units each, price ceiling
8–28 points), each bot starts each playing with 24 capacity units, bids stay
hidden until both are in, a bid counts only above cost (3 points per unit) and
at or below the ceiling, the lowest valid bid wins and earns bid − cost, equal
bids go to seat A (fixed seat priority), and the whole sequence is played
twice with seats swapped. Screens: live arena (play/pause/step), replay from
seed with a why-won/lost explanation per order, a round-robin leaderboard of
the four built-in bots (Sprint, Marge, Taktik, Zufall-fix), a version
comparison (v1 vs v2 of a strategy family against the same opponents on the
same seeds, listing every order whose winner changed), and a developer panel
with the bot interface plus JSON export/import of full duel logs. Same seed +
same bots always produce the identical log hash, shown large on the arena and
replay screens. No network requests, no external fonts or scripts, no money,
wallets or sign-in — plain static files.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in a desktop browser
```

Any static HTTP server works (ES modules do not load from `file://`).

## Bot interface

A bot is a plain JS function of the state it is allowed to see
(`game/src/bot-interface.js`):

```js
import { createBot } from './src/bot-interface.js';

const myBot = createBot('my-bot', 'My Bot', (visible) => {
  // visible = { orderIndex, ordersLeft, size, ceiling, cost, capacityLeft,
  //             opponentCapacityLeft, score, opponentScore, seat, seed, rng }
  return visible.cost + 2; // integer bid above cost, at/below ceiling…
  // …or return null to pass
});
```

`validateBid(bid, order, capacityLeft)` enforces the rules: integer, strictly
above cost, not above the ceiling, enough capacity left. To add a bot, write
one like the reference bots in `game/src/reference-bots.js` and add it to
`REFERENCE_BOTS` (or a new family in `BOT_FAMILIES` for version comparison).
Duel logs export/import as JSON via `exportDuelLogJson()` /
`importDuelLogJson()` in `game/src/duel-log.js`; imports are hash-checked and
load straight into the replay screen.

No third-party libraries are used. `vendor/makefun-game.ts` is make.fun's
vendored dossier library, included unchanged for the submission build.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wb8h7f8k&utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
