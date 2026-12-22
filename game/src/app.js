// BotArena UI: arena (live duel), replay, leaderboard, version comparison and
// developer panel — every screen renders real output of duel-engine.js.

import { runDuel } from './duel-engine.js';
import { REFERENCE_BOTS, BOT_FAMILIES, botById } from './reference-bots.js';
import { roundRobinLeaderboard, compareBotVersions } from './leaderboard.js';
import { exportDuelLogJson, importDuelLogJson, downloadDuelLogJson } from './duel-log.js';

const params = new URLSearchParams(location.search);
const state = {
  screen: params.get('screen') || 'arena',
  botX: params.get('x') || 'marge-v1',
  botY: params.get('y') || 'taktik-v1',
  seed: params.get('seed') || 'arena-7',
  step: Number(params.get('step') ?? 11), // flat index 0..59 across both playings
  playing: false,
  timer: null,
  imported: null,
  family: params.get('family') || 'taktik',
  versionX: 'v1', versionY: 'v2',
};
const app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function currentLog() {
  if (state.imported) return state.imported;
  return runDuel(botById(state.botX), botById(state.botY), state.seed);
}
function botName(id) {
  const ref = REFERENCE_BOTS.find((b) => b.id === id);
  if (ref) return ref.name;
  return id.replace(/-v(\d)$/, ' v$1').replace(/^./, (c) => c.toUpperCase());
}
function botColor(id) {
  const ref = REFERENCE_BOTS.find((b) => b.id === id);
  return ref ? ref.color : '#aebadd';
}

function header() {
  const tabs = [['arena', '⚔ Arena'], ['replay', '⏪ Replay'], ['leaderboard', '🏆 Leaderboard'],
    ['compare', '⇄ Version compare'], ['developer', '</> Developer']];
  return `<header><h1>Bot<span class="accent">Arena</span></h1>
    <span class="tag">sealed-bid delivery duels for autonomous bots — every duel replays from its seed</span></header>
    <nav>${tabs.map(([id, label]) => `<button data-screen="${id}" class="${state.screen === id ? 'on' : ''}">${label}</button>`).join('')}</nav>`;
}

function seedBar(log, verdict) {
  return `<div class="seedbar">
    <span><span class="lab">SEED&nbsp;</span><span class="big">${esc(log.seed)}</span></span>
    <span><span class="lab">LOG HASH&nbsp;</span><span class="big hash">${log.hash}</span></span>
    <span class="verdict">${verdict}</span></div>`;
}

function botCard(seat, botId, bid, valid, reason, capacity, score, isWinner) {
  const bidHtml = bid === null
    ? `<div class="bid pass">PASS</div>`
    : `<div class="bid ${valid ? '' : 'invalid'}">${bid} <small>pts${valid ? '' : ' ✗ ' + esc(reason)}</small></div>`;
  return `<div class="card ${isWinner ? 'winner' : ''}">
    <div class="seat">SEAT ${seat}${seat === 'A' ? ' · tie priority' : ''}</div>
    <div class="botname" style="color:${botColor(botId)}">${esc(botName(botId))}${isWinner ? ' ★' : ''}</div>
    ${bidHtml}
    <div class="meta"><span>capacity left <b>${capacity}</b> / 24</span><span>score <b>${score}</b></span></div>
    <div class="capbar"><i style="width:${(capacity / 24) * 100}%;background:${botColor(botId)}"></i></div>
  </div>`;
}

// Shared duel view for arena + replay: step is a flat 0..59 index.
function duelView(log, mode) {
  const step = Math.max(0, Math.min(59, state.step));
  const playingIdx = step < 30 ? 0 : 1;
  const entry = log.playings[playingIdx].entries[step % 30];
  const p = log.playings[playingIdx];
  const verdict = log.winner
    ? `${esc(botName(log.winner))} wins ${Math.max(log.totalX, log.totalY)}–${Math.min(log.totalX, log.totalY)}`
    : `draw ${log.totalX}–${log.totalY}`;
  const strip = log.playings.map((pl, pi) => `<div class="strip">${pl.entries.map((e, k) => {
    const flat = pi * 30 + k;
    const bg = e.winner === null ? '#232f57' : botColor(e.winner === 'A' ? pl.seatA : pl.seatB);
    return `<i data-step="${flat}" class="${flat === step ? 'cur' : ''}" style="background:${bg}33;border:1px solid ${bg}" title="order ${k + 1}">${k + 1}</i>`;
  }).join('')}</div>`).join('');
  return `${seedBar(log, verdict)}
  <div class="duel">
    ${botCard('A', p.seatA, entry.bidA, entry.validA, entry.reasonA, entry.capacityA, entry.scoreA, entry.winner === 'A')}
    <div class="card ordercard">
      <div class="ono">PLAYING ${playingIdx + 1} OF 2 · ORDER ${entry.orderIndex + 1} / 30</div>
      <div class="size">${entry.size} <small style="font-size:20px;color:#9aa7c7">units</small></div>
      <div class="ceil">price ceiling <b>${entry.ceiling}</b> pts · cost ${entry.cost} pts</div>
      <div class="ceil" style="font-size:15px;margin-top:4px">seats ${playingIdx === 0 ? 'as drawn' : 'swapped'} · capacity reset to 24 each playing</div>
    </div>
    ${botCard('B', p.seatB, entry.bidB, entry.validB, entry.reasonB, entry.capacityB, entry.scoreB, entry.winner === 'B')}
  </div>
  <div class="why">${entry.winner ? '★ ' + esc(botName(entry.winner === 'A' ? p.seatA : p.seatB)) + ' takes it (+' + entry.earned + ' pts) — ' : ''}${esc(entry.why)}</div>
  ${strip}
  <div class="transport">
    <button class="btn" data-act="start">⏮</button>
    <button class="btn" data-act="back">◀ step back</button>
    ${mode === 'arena' ? `<button class="btn" data-act="play">${state.playing ? '⏸ pause' : '▶ play'}</button>` : ''}
    <button class="btn" data-act="fwd">step forward ▶</button>
    <button class="btn" data-act="end">⏭</button>
    <span class="pos">order ${step + 1} of 60 · playing ${playingIdx + 1} score so far ${entry.scoreA}–${entry.scoreB} · duel total ${log.totalX}–${log.totalY}</span>
  </div>`;
}

const RULES = `<div class="rules"><b>Duel rules:</b> 30 delivery orders per sequence (1–5 units each, price ceiling 8–28 pts).
Each bot starts <b>each playing with 24 capacity units</b>. Both bots bid hidden integers or pass; a bid counts only
<b>above cost (3 pts/unit)</b>, at or below the ceiling, with enough capacity left. <b>Lowest valid bid wins</b> and earns
bid − cost; <b>equal bids go to seat A</b> (fixed seat priority); no valid bid → nobody. The sequence is played
<b>twice with seats swapped</b>; higher total wins, equal totals draw. Same seed + same bots = identical log hash.</div>`;

function botOptions(selected) {
  return REFERENCE_BOTS.map((b) => `<option value="${b.id}" ${b.id === selected ? 'selected' : ''}>${b.name}</option>`).join('');
}

function arenaScreen() {
  const log = currentLog();
  return `${header()}
  <div class="controls"><label>Bot X <select id="botX">${botOptions(state.botX)}</select></label>
    <label>Bot Y <select id="botY">${botOptions(state.botY)}</select></label>
    <label>Seed <input type="text" id="seed" value="${esc(state.seed)}" size="12"></label>
    <button class="btn" id="newDuel">↻ run duel</button>
    <span style="color:#9aa7c7">hidden bids revealed order by order</span></div>
  ${duelView(log, 'arena')}${RULES}`;
}

function replayScreen() {
  const log = currentLog();
  return `${header()}
  <div class="controls"><label>Replay seed <input type="text" id="seed" value="${esc(state.seed)}" size="12"></label>
    <label>Bot X <select id="botX">${botOptions(state.botX)}</select></label>
    <label>Bot Y <select id="botY">${botOptions(state.botY)}</select></label>
    <button class="btn" id="newDuel">open replay</button>
    <span style="color:#9aa7c7">${state.imported ? 'showing imported duel log' : 'rebuilt from seed — identical hash proves determinism'}</span></div>
  ${duelView(log, 'replay')}${RULES}`;
}

function developerPanel(log) {
  return `<div class="dev"><b style="color:#ffd166">Developer — bot interface &amp; duel log</b><br>
  A bot is a JS function of the visible state: <code>createBot(id, name, (visible) =&gt; bidOrNull)</code> where
  <code>visible = { size, ceiling, cost, capacityLeft, opponentCapacityLeft, ordersLeft, score, opponentScore, seat, seed, rng }</code>.
  Return an integer bid above cost and at/below the ceiling, or <code>null</code> to pass — <code>validateBid()</code> in
  <code>src/bot-interface.js</code> enforces it. Full duel logs export/import as JSON via
  <code>exportDuelLogJson()</code> / <code>importDuelLogJson()</code> in <code>src/duel-log.js</code> (hash-checked on import).
  <div class="row"><button class="btn" id="exportLog">⬇ export duel log JSON</button>
  <button class="btn" id="copyLog">⧉ copy JSON</button>
  <button class="btn" id="importLog">⬆ import JSON below → replay</button>
  <span id="devMsg" style="color:#2ec4b6"></span></div>
  <textarea id="logText" placeholder="Paste an exported duel log JSON here, then import — it loads into the replay screen.">${esc(exportDuelLogJson(log).slice(0, 400))}…</textarea></div>`;
}

function leaderboardScreen() {
  const seeds = ['league-1', 'league-2', 'league-3', 'league-4', 'league-5', 'league-6'];
  const { rows } = roundRobinLeaderboard(seeds);
  const log = currentLog();
  return `${header()}
  <h2>Round-robin leaderboard</h2>
  <div class="sub">All 4 built-in bots, every pair on ${seeds.length} seeds — each duel plays the 30 orders twice with seats swapped.
  League points: 3 per win, 1 per draw.</div>
  <table><tr><th># BOT</th><th>PLAYED</th><th>W</th><th>D</th><th>L</th><th>POINTS</th><th>AVG SCORE</th><th>SCORE FOR–AGAINST</th></tr>
  ${rows.map((r, i) => `<tr><td><span class="dot" style="background:${r.bot.color}"></span><b>${i + 1}. ${esc(r.bot.name)}</b>
    <span style="color:#8fa0c9;font-size:14px">${esc(r.bot.blurb.split(' — ')[1] || '')}</span></td>
    <td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td>
    <td><b style="color:#ffd166;font-size:21px">${r.points}</b></td><td>${r.averageScore.toFixed(1)}</td>
    <td>${r.scoreFor}–${r.scoreAgainst}</td></tr>`).join('')}</table>
  ${developerPanel(log)}`;
}

function compareScreen() {
  const seeds = ['cmp-1', 'cmp-2', 'cmp-3', 'cmp-4'];
  const opponents = REFERENCE_BOTS.map((b) => b.id).filter((id) => !id.startsWith(state.family + '-')).slice(0, 3);
  const cmp = compareBotVersions(state.family, state.versionX, state.versionY, opponents, seeds);
  const famOptions = BOT_FAMILIES.map((f) => `<option value="${f.family}" ${f.family === state.family ? 'selected' : ''}>${esc(f.label)}</option>`).join('');
  return `${header()}
  <div class="controls"><label>Strategy family <select id="family">${famOptions}</select></label>
    <span><b>${esc(cmp.botX.name)}</b> vs <b>${esc(cmp.botY.name)}</b> — same 3 opponents, same ${seeds.length} seeds (${seeds.join(', ')})</span></div>
  <h2>Version comparison: ${esc(cmp.botY.name)} scores <span class="${cmp.totalDiff >= 0 ? 'pos' : 'neg'}">${cmp.totalDiff >= 0 ? '+' : ''}${cmp.totalDiff}</span> vs ${esc(cmp.botX.name)}</h2>
  <table><tr><th>OPPONENT</th><th>${esc(cmp.botX.name.toUpperCase())} SCORE</th><th>${esc(cmp.botY.name.toUpperCase())} SCORE</th><th>DIFFERENCE</th><th>OPPONENT vs X / vs Y</th></tr>
  ${cmp.perOpponent.map((r) => `<tr><td><span class="dot" style="background:${r.opponent.color}"></span><b>${esc(r.opponent.name)}</b></td>
    <td>${r.scoreX}</td><td>${r.scoreY}</td>
    <td class="${r.diff >= 0 ? 'pos' : 'neg'}">${r.diff >= 0 ? '+' : ''}${r.diff}</td>
    <td>${r.oppVsX} / ${r.oppVsY}</td></tr>`).join('')}</table>
  <div class="sub" style="margin-top:12px"><b style="color:#e8ecf8">${cmp.changedOrders.length} orders changed winner</b> between ${esc(cmp.botX.name)} and ${esc(cmp.botY.name)} (first ${Math.min(6, cmp.changedOrders.length)} shown):</div>
  <div class="changed"><table><tr><th>OPPONENT</th><th>SEED</th><th>PLAYING</th><th>ORDER</th><th>SIZE / CEILING</th><th>${esc(cmp.botX.name.toUpperCase())}</th><th>${esc(cmp.botY.name.toUpperCase())}</th></tr>
  ${cmp.changedOrders.slice(0, 6).map((c) => `<tr><td>${esc(c.opponent)}</td><td>${esc(c.seed)}</td><td>${c.playing}</td>
    <td>#${c.orderIndex + 1}</td><td>${c.size} units / ${c.ceiling} pts</td><td>${esc(c.before)}</td><td><b>${esc(c.after)}</b></td></tr>`).join('')}</table></div>`;
}

function developerScreen() {
  return `${header()}<h2>Developer page</h2>
  <div class="sub">Write a bot, export a duel, import it back into replay. Everything runs locally; no network, no sign-in.</div>
  ${developerPanel(currentLog())}${RULES}`;
}

function render() {
  app.innerHTML = { arena: arenaScreen, replay: replayScreen, leaderboard: leaderboardScreen,
    compare: compareScreen, developer: developerScreen }[state.screen]();
  app.querySelectorAll('[data-screen]').forEach((b) => b.onclick = () => { stopPlay(); state.screen = b.dataset.screen; render(); });
  app.querySelectorAll('[data-step]').forEach((el) => el.onclick = () => { state.step = Number(el.dataset.step); render(); });
  app.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => transport(b.dataset.act));
  const nd = document.getElementById('newDuel');
  if (nd) nd.onclick = () => {
    state.botX = document.getElementById('botX').value;
    state.botY = document.getElementById('botY').value;
    state.seed = document.getElementById('seed').value || 'arena-7';
    state.imported = null; state.step = 0; render();
  };
  const fam = document.getElementById('family');
  if (fam) fam.onchange = () => { state.family = fam.value; render(); };
  const ex = document.getElementById('exportLog');
  if (ex) ex.onclick = () => downloadDuelLogJson(currentLog());
  const cp = document.getElementById('copyLog');
  if (cp) cp.onclick = async () => {
    document.getElementById('logText').value = exportDuelLogJson(currentLog());
    try { await navigator.clipboard.writeText(exportDuelLogJson(currentLog())); } catch { /* textarea holds it */ }
    document.getElementById('devMsg').textContent = 'full JSON copied / shown below';
  };
  const im = document.getElementById('importLog');
  if (im) im.onclick = () => {
    try {
      state.imported = importDuelLogJson(document.getElementById('logText').value);
      state.seed = state.imported.seed; state.step = 0; state.screen = 'replay'; render();
    } catch (err) { document.getElementById('devMsg').textContent = 'import failed: ' + err.message; }
  };
}
function stopPlay() { state.playing = false; if (state.timer) clearInterval(state.timer); state.timer = null; }
function transport(act) {
  if (act === 'fwd') state.step = Math.min(59, state.step + 1);
  if (act === 'back') state.step = Math.max(0, state.step - 1);
  if (act === 'start') state.step = 0;
  if (act === 'end') state.step = 59;
  if (act === 'play') {
    if (state.playing) stopPlay();
    else {
      state.playing = true;
      state.timer = setInterval(() => {
        if (state.step >= 59) { stopPlay(); render(); return; }
        state.step++; render();
      }, 650);
    }
  }
  render();
}
render();
