// Deterministic sealed-bid duel engine.
//
// Rules (exactly as briefed): a sequence is 30 delivery orders; each order
// needs 1-5 capacity units and has a price ceiling of 8-28 points. Each bot
// starts EACH playing with 24 capacity units. On every order both bots see
// the order size, the ceiling and their own remaining capacity, then submit
// one hidden integer bid or pass. A bid counts only above cost (3 points per
// unit), at or below the ceiling, with enough capacity left. The lowest
// valid bid wins and earns bid - cost; equal valid bids go to seat A (fixed
// seat priority). No valid bid: the order goes to nobody. The same sequence
// is played twice with seats swapped; higher total score wins, equal draws.

import { COST_PER_UNIT, START_CAPACITY, ORDERS_PER_SEQUENCE, validateBid } from './bot-interface.js';

export const TIE_PRIORITY_SEAT = 'A';

// Small deterministic PRNG (mulberry32) fed from a string seed, so the same
// seed always deals the same 30 orders and the same bot randomness.
export function seedToInt(text) {
  let h = 2166136261;
  const s = String(text);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function makeRng(seedText) {
  let state = seedToInt(seedText) || 1;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(seed) {
  const rng = makeRng('orders:' + seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_SEQUENCE; i++) {
    orders.push({ index: i, size: 1 + Math.floor(rng() * 5), ceiling: 8 + Math.floor(rng() * 21) });
  }
  return orders;
}

function visibleState(botSeat, order, mine, theirs, seed, rng) {
  return {
    orderIndex: order.index,
    ordersLeft: ORDERS_PER_SEQUENCE - order.index,
    size: order.size,
    ceiling: order.ceiling,
    cost: COST_PER_UNIT * order.size,
    capacityLeft: mine.capacity,
    opponentCapacityLeft: theirs.capacity,
    score: mine.score,
    opponentScore: theirs.score,
    seat: botSeat,
    seed,
    rng,
  };
}

// One playing of the sequence: seatA and seatB are bot objects. Both start
// fresh at 24 capacity. Returns per-order log entries plus final tallies.
export function playSequence(orders, seatA, seatB, seed, playing) {
  const side = {
    A: { bot: seatA, capacity: START_CAPACITY, score: 0, won: 0 },
    B: { bot: seatB, capacity: START_CAPACITY, score: 0, won: 0 },
  };
  const rngA = makeRng('bot:' + seed + ':' + playing + ':' + seatA.id);
  const rngB = makeRng('bot:' + seed + ':' + playing + ':' + seatB.id);
  const entries = [];
  for (const order of orders) {
    const bidA = seatA.decide(visibleState('A', order, side.A, side.B, seed, rngA));
    const bidB = seatB.decide(visibleState('B', order, side.B, side.A, seed, rngB));
    const checkA = validateBid(bidA, order, side.A.capacity);
    const checkB = validateBid(bidB, order, side.B.capacity);
    let winner = null;
    let why;
    if (checkA.valid && checkB.valid) {
      if (bidA < bidB) { winner = 'A'; why = 'lower bid wins (' + bidA + ' < ' + bidB + ')'; }
      else if (bidB < bidA) { winner = 'B'; why = 'lower bid wins (' + bidB + ' < ' + bidA + ')'; }
      else { winner = TIE_PRIORITY_SEAT; why = 'equal bids ' + bidA + ' — tie goes to seat A (fixed seat priority)'; }
    } else if (checkA.valid || checkB.valid) {
      winner = checkA.valid ? 'A' : 'B';
      const loserCheck = checkA.valid ? checkB : checkA;
      why = 'only valid bid (opponent: ' + loserCheck.reason + ')';
    } else {
      why = 'no valid bid — order goes to nobody (' + checkA.reason + ' / ' + checkB.reason + ')';
    }
    const cost = COST_PER_UNIT * order.size;
    let earned = 0;
    if (winner) {
      earned = (winner === 'A' ? bidA : bidB) - cost;
      side[winner].capacity -= order.size;
      side[winner].score += earned;
      side[winner].won += 1;
    }
    entries.push({
      playing, orderIndex: order.index, size: order.size, ceiling: order.ceiling, cost,
      bidA: bidA ?? null, bidB: bidB ?? null,
      validA: checkA.valid, validB: checkB.valid,
      reasonA: checkA.reason, reasonB: checkB.reason,
      winner, why, earned,
      capacityA: side.A.capacity, capacityB: side.B.capacity,
      scoreA: side.A.score, scoreB: side.B.score,
    });
  }
  return { entries, scoreA: side.A.score, scoreB: side.B.score, wonA: side.A.won, wonB: side.B.won };
}

// A full duel: the sequence played twice, seats swapped, capacity reset to
// 24 for each playing. Totals decide; equal totals draw.
export function runDuel(botX, botY, seed) {
  const orders = generateOrders(seed);
  const first = playSequence(orders, botX, botY, seed, 1);
  const second = playSequence(orders, botY, botX, seed, 2);
  const totalX = first.scoreA + second.scoreB;
  const totalY = first.scoreB + second.scoreA;
  const log = {
    format: 'botarena-duel-log/v1',
    seed: String(seed),
    botX: botX.id, botY: botY.id,
    tiePrioritySeat: TIE_PRIORITY_SEAT,
    orders,
    playings: [
      { playing: 1, seatA: botX.id, seatB: botY.id, entries: first.entries, scoreA: first.scoreA, scoreB: first.scoreB },
      { playing: 2, seatA: botY.id, seatB: botX.id, entries: second.entries, scoreA: second.scoreA, scoreB: second.scoreB },
    ],
    totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : null,
  };
  log.hash = hashDuelLog(log);
  return log;
}

// Short stable fingerprint of the whole log (FNV-1a over its canonical JSON
// without the hash field). Same seed + same bots => identical hash.
export function hashDuelLog(log) {
  const { hash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h1 = 2166136261, h2 = 4242424242;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619);
    h2 = Math.imul(h2 ^ text.charCodeAt(i), 1597334677);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
