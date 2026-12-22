// Bot interface: a bot is a plain function. It receives only the state it is
// allowed to see and returns one hidden integer bid, or null to pass.
//
//   const myBot = createBot('my-bot', 'My Bot', (visible) => {
//     // visible = { orderIndex, ordersLeft, size, ceiling, cost,
//     //             capacityLeft, opponentCapacityLeft, score, opponentScore,
//     //             seat, seed, rng }
//     return visible.cost + 2;        // bid 2 points above cost, or
//     return null;                    // pass on this order
//   });
//
// A bid only counts when it is strictly above cost (3 points per capacity
// unit), not above the order's price ceiling, and the bot still has enough
// capacity for the order. Anything else is treated as no valid bid.

export const COST_PER_UNIT = 3;
export const START_CAPACITY = 24;
export const ORDERS_PER_SEQUENCE = 30;

export function createBot(id, name, decide, blurb = '') {
  if (typeof decide !== 'function') throw new Error('bot ' + id + ' needs a decide function');
  return Object.freeze({ id, name, decide, blurb });
}

// Returns { valid, reason } for a submitted bid. reason explains, in words a
// replay can show, why a bid did or did not count.
export function validateBid(bid, order, capacityLeft) {
  const cost = COST_PER_UNIT * order.size;
  if (bid === null || bid === undefined) return { valid: false, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not an integer bid' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity left' };
  if (bid <= cost) return { valid: false, reason: 'bid not above cost ' + cost };
  if (bid > order.ceiling) return { valid: false, reason: 'bid above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid bid' };
}

// Clamp a desired margin into a legal bid, or pass when no legal bid exists.
export function bidWithMargin(visible, margin) {
  const bid = visible.cost + Math.max(1, Math.round(margin));
  if (bid > visible.ceiling) return null;
  if (visible.capacityLeft < visible.size) return null;
  return bid;
}
