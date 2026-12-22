// Built-in deterministic reference bots. Each is a createBot() function of
// the visible state only, so every duel replays exactly from its seed.
// Version variants (v1/v2) share a family with different parameters, which
// is what the version-comparison screen pits against the same opponents.

import { createBot, bidWithMargin } from './bot-interface.js';

// Sprint: bids barely above cost to win volume before capacity runs out.
export function makeSprintBot(margin) {
  return (v) => {
    if (v.capacityLeft < v.size) return null;
    return bidWithMargin(v, margin);
  };
}
// Marge: only plays orders that pay a healthy margin per unit.
export function makeMargeBot(minMarginPerUnit, askPerUnit) {
  return (v) => {
    const headroom = v.ceiling - v.cost;
    if (headroom < Math.ceil(minMarginPerUnit * v.size)) return null;
    return bidWithMargin(v, Math.min(headroom, Math.ceil(askPerUnit * v.size)));
  };
}
// Taktik: adapts the margin to scarcity — capacity left vs orders left, and
// whether it is ahead or behind on score.
export function makeTaktikBot(base, scarcityWeight, catchUp) {
  return (v) => {
    const scarcity = v.capacityLeft / Math.max(1, v.ordersLeft); // units per order left
    let margin = base + scarcityWeight * Math.max(0, 1.2 - scarcity) * v.size;
    if (v.score < v.opponentScore) margin -= catchUp;           // behind: bid keener
    if (v.ordersLeft <= 4 && v.capacityLeft >= v.size) margin = Math.min(margin, 1); // spend it or lose it
    if (v.capacityLeft < v.size) return null;
    return bidWithMargin(v, Math.max(1, Math.round(margin)));
  };
}
// Zufall-fix: seeded pseudo-random margins; same seed, same bids, always.
export function makeZufallBot(maxMargin, passChance) {
  return (v) => {
    const roll = v.rng();
    if (roll < passChance) return null;
    const margin = 1 + Math.floor(v.rng() * maxMargin);
    return bidWithMargin(v, margin);
  };
}

export const BOT_FAMILIES = [
  { family: 'sprint', label: 'Sprint — low bids, high volume',
    versions: [
      { version: 'v1', make: () => makeSprintBot(1) },
      { version: 'v2', make: () => makeSprintBot(2) },
    ] },
  { family: 'marge', label: 'Marge — margin first',
    versions: [
      { version: 'v1', make: () => makeMargeBot(1.5, 2.4) },
      { version: 'v2', make: () => makeMargeBot(1.0, 1.8) },
    ] },
  { family: 'taktik', label: 'Taktik — adapts to capacity & score',
    versions: [
      { version: 'v1', make: () => makeTaktikBot(2, 2.0, 1) },
      { version: 'v2', make: () => makeTaktikBot(3, 3.2, 2) },
    ] },
  { family: 'zufall', label: 'Zufall-fix — seeded pseudo-random',
    versions: [
      { version: 'v1', make: () => makeZufallBot(6, 0.15) },
      { version: 'v2', make: () => makeZufallBot(4, 0.05) },
    ] },
];

export function botFromFamily(family, version) {
  const fam = BOT_FAMILIES.find((f) => f.family === family);
  const ver = fam.versions.find((v) => v.version === version) || fam.versions[0];
  const name = fam.label.split(' — ')[0] + ' ' + ver.version;
  return createBot(family + '-' + ver.version, name, ver.make(), fam.label);
}

// The four reference bots used in the arena and the round-robin league
// (v1 of each family), each with its display colour.
export const REFERENCE_BOTS = [
  { ...botFromFamily('sprint', 'v1'), color: '#ff7847' },
  { ...botFromFamily('marge', 'v1'), color: '#2ec4b6' },
  { ...botFromFamily('taktik', 'v1'), color: '#ffd166' },
  { ...botFromFamily('zufall', 'v1'), color: '#c77dff' },
];

export function botById(id) {
  return REFERENCE_BOTS.find((b) => b.id === id) || REFERENCE_BOTS[0];
}
