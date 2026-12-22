// Duel log export / import. A finished duel is a plain JSON object (seed,
// bots, the 30 orders, both playings with every bid and reason, totals and
// hash), so it can be copied, downloaded, pasted back and replayed anywhere.

import { hashDuelLog } from './duel-engine.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}

export function downloadDuelLogJson(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'botarena-duel-' + log.seed + '-' + log.hash + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

// Parse and validate an imported log. Throws with a readable message when the
// text is not a BotArena duel log; recomputes the hash so a tampered or
// truncated log is flagged instead of silently replayed.
export function importDuelLogJson(text) {
  let log;
  try { log = JSON.parse(text); } catch { throw new Error('not valid JSON'); }
  if (!log || log.format !== 'botarena-duel-log/v1') throw new Error('missing format "botarena-duel-log/v1"');
  if (!Array.isArray(log.orders) || log.orders.length !== 30) throw new Error('a duel log holds exactly 30 orders');
  if (!Array.isArray(log.playings) || log.playings.length !== 2) throw new Error('a duel log holds two playings (seats swapped)');
  for (const p of log.playings) {
    if (!Array.isArray(p.entries) || p.entries.length !== 30) throw new Error('each playing holds 30 order entries');
  }
  const recomputed = hashDuelLog(log);
  if (log.hash && log.hash !== recomputed) throw new Error('hash mismatch: log says ' + log.hash + ', contents hash to ' + recomputed);
  log.hash = recomputed;
  return log;
}
