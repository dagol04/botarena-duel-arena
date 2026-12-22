// Round-robin league and version comparison, both computed live from the
// duel engine — no stored results anywhere.

import { runDuel } from './duel-engine.js';
import { REFERENCE_BOTS, botFromFamily } from './reference-bots.js';

// Every pair of built-in bots meets on `seedsPerPair` seeds; each duel already
// plays the sequence twice with seats swapped, so both seat orders are covered.
export function roundRobinLeaderboard(seeds) {
  const table = new Map(REFERENCE_BOTS.map((b) => [b.id, {
    bot: b, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scoreFor: 0, scoreAgainst: 0,
  }]));
  const matches = [];
  for (let i = 0; i < REFERENCE_BOTS.length; i++) {
    for (let j = i + 1; j < REFERENCE_BOTS.length; j++) {
      for (const seed of seeds) {
        const log = runDuel(REFERENCE_BOTS[i], REFERENCE_BOTS[j], seed);
        const a = table.get(log.botX), b = table.get(log.botY);
        a.played++; b.played++;
        a.scoreFor += log.totalX; a.scoreAgainst += log.totalY;
        b.scoreFor += log.totalY; b.scoreAgainst += log.totalX;
        if (log.winner === log.botX) { a.wins++; b.losses++; a.points += 3; }
        else if (log.winner === log.botY) { b.wins++; a.losses++; b.points += 3; }
        else { a.draws++; b.draws++; a.points += 1; b.points += 1; }
        matches.push(log);
      }
    }
  }
  const rows = [...table.values()].sort((x, y) =>
    y.points - x.points || (y.scoreFor - y.scoreAgainst) - (x.scoreFor - x.scoreAgainst));
  for (const r of rows) r.averageScore = r.played ? (r.scoreFor / r.played) : 0;
  return { rows, matches };
}

// Version X vs version Y of one family, against the same opponents on the
// same seeds. Reports the score difference per opponent and every order
// whose winner changed between the two versions' duels.
export function compareBotVersions(family, versionX, versionY, opponentIds, seeds) {
  const botX = botFromFamily(family, versionX);
  const botY = botFromFamily(family, versionY);
  const opponents = REFERENCE_BOTS.filter((b) => opponentIds.includes(b.id));
  const perOpponent = [];
  const changedOrders = [];
  let totalDiff = 0;
  for (const opp of opponents) {
    let scoreX = 0, scoreY = 0, oppVsX = 0, oppVsY = 0;
    for (const seed of seeds) {
      const duelX = runDuel(botX, opp, seed);
      const duelY = runDuel(botY, opp, seed);
      scoreX += duelX.totalX; oppVsX += duelX.totalY;
      scoreY += duelY.totalX; oppVsY += duelY.totalY;
      for (let p = 0; p < 2; p++) {
        for (let k = 0; k < 30; k++) {
          const ex = duelX.playings[p].entries[k];
          const ey = duelY.playings[p].entries[k];
          // Normalise to "did the compared bot win this order" (seat differs by playing).
          const wonX = ex.winner === (p === 0 ? 'A' : 'B');
          const wonY = ey.winner === (p === 0 ? 'A' : 'B');
          const oppWonX = ex.winner !== null && !wonX;
          const oppWonY = ey.winner !== null && !wonY;
          if (wonX !== wonY || oppWonX !== oppWonY) {
            changedOrders.push({
              opponent: opp.name, seed, playing: p + 1, orderIndex: k,
              size: ex.size, ceiling: ex.ceiling,
              before: wonX ? botX.name + ' won' : oppWonX ? opp.name + ' won' : 'nobody',
              after: wonY ? botY.name + ' won' : oppWonY ? opp.name + ' won' : 'nobody',
            });
          }
        }
      }
    }
    perOpponent.push({ opponent: opp, scoreX, scoreY, oppVsX, oppVsY, diff: scoreY - scoreX });
    totalDiff += scoreY - scoreX;
  }
  return { botX, botY, perOpponent, changedOrders, totalDiff, seeds };
}
