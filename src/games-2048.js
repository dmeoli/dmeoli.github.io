// 2048: slide the tiles with the arrow keys; two equal tiles that meet merge
// into their sum, a power of two, and the goal is the 2048 tile (2^11). The
// algorithmic hook is the computer player: an EXPECTIMAX search, the version of
// minimax for a game against chance — a MAX layer over your four moves and,
// between them, a CHANCE layer that averages over where the random 2 or 4
// spawns. A short search with a hand heuristic (empty cells, a monotone
// gradient, the largest tile in a corner) plays a good game; Hint shows its
// move, Auto lets it play on.

import { t, onLang } from './i18n.js';

const $ = id => document.getElementById(id);
const N = 4;
let grid, score, best = 0, won, over, timer = null, hintDir = -1;

// ------------------------------------------------------------------ rules
const empties = g => { const e = []; for (let i = 0; i < N * N; i++) if (!g[i]) e.push(i); return e; };
function spawn(g) { const e = empties(g); if (e.length) g[e[Math.floor(Math.random() * e.length)]] = Math.random() < 0.9 ? 2 : 4; }
function slide(line) { const r = line.filter(x => x); let gain = 0; for (let i = 0; i < r.length - 1; i++) if (r[i] === r[i + 1]) { r[i] *= 2; gain += r[i]; r.splice(i + 1, 1); } while (r.length < N) r.push(0); return { r, gain }; }
// dir: 0 left, 1 right, 2 up, 3 down
function move(g, dir) {
  const ng = g.slice(); let gain = 0, changed = false;
  for (let k = 0; k < N; k++) {
    const line = [];
    for (let j = 0; j < N; j++) line.push(ng[dir < 2 ? k * N + j : j * N + k]);
    if (dir === 1 || dir === 3) line.reverse();
    const s = slide(line); gain += s.gain;
    if (dir === 1 || dir === 3) s.r.reverse();
    for (let j = 0; j < N; j++) { const idx = dir < 2 ? k * N + j : j * N + k; if (ng[idx] !== s.r[j]) changed = true; ng[idx] = s.r[j]; }
  }
  return { g: ng, gain, changed };
}
const canMove = g => { for (let d = 0; d < 4; d++) if (move(g, d).changed) return true; return false; };

// ------------------------------------------------------------------ expectimax
const lg = v => v ? Math.log2(v) : 0;
function heur(g) {
  let emp = 0, sm = 0, mono = 0, mx = 0;
  for (let i = 0; i < N * N; i++) { if (!g[i]) emp++; else if (g[i] > mx) mx = g[i]; }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const v = lg(g[r * N + c]);
    if (c < N - 1) { const w = lg(g[r * N + c + 1]); sm -= Math.abs(v - w); mono += v - w; }
    if (r < N - 1) { const w = lg(g[(r + 1) * N + c]); sm -= Math.abs(v - w); mono += v - w; }
  }
  const corner = [g[0], g[N - 1], g[N * N - N], g[N * N - 1]].includes(mx) ? lg(mx) * 2 : 0;
  return emp * 2.7 + sm * 0.1 + Math.abs(mono) * 0.05 + corner + lg(mx);
}
function expecti(g, depth, isMax) {
  if (depth === 0) return heur(g);
  if (isMax) {
    let best = -Infinity;
    for (let d = 0; d < 4; d++) { const m = move(g, d); if (m.changed) best = Math.max(best, expecti(m.g, depth, false)); }
    return best === -Infinity ? heur(g) : best;
  }
  let es = empties(g); if (!es.length) return heur(g);
  if (es.length > 6) es = es.sort(() => Math.random() - 0.5).slice(0, 6);
  let sum = 0, wt = 0;
  for (const i of es) for (const [v, p] of [[2, 0.9], [4, 0.1]]) { const ng = g.slice(); ng[i] = v; sum += p * expecti(ng, depth - 1, true); wt += p; }
  return sum / wt;
}
function bestMove(g) {
  const depth = empties(g).length > 8 ? 2 : 3;
  let best = -Infinity, bd = -1;
  for (let d = 0; d < 4; d++) { const m = move(g, d); if (!m.changed) continue; const v = expecti(m.g, depth, false); if (v > best) { best = v; bd = d; } }
  return bd;
}

// ------------------------------------------------------------------ play
function reset() { stop(); grid = Array(N * N).fill(0); score = 0; won = false; over = false; spawn(grid); spawn(grid); hintDir = -1; render(); }
function doMove(dir) {
  if (over) return false;
  const m = move(grid, dir);
  if (!m.changed) return false;
  grid = m.g; score += m.gain; if (score > best) best = score;
  if (!won && grid.includes(2048)) { won = true; }
  spawn(grid);
  if (!canMove(grid)) over = true;
  hintDir = -1; render();
  return true;
}
function hint() { if (over) return; hintDir = bestMove(grid); render(); }
function auto() {
  if (timer) return stop();
  $('auto').textContent = t('Stop', 'Ferma');
  timer = setInterval(() => { const d = bestMove(grid); if (d < 0 || !doMove(d)) stop(); }, 120);
}
function stop() { clearInterval(timer); timer = null; const a = $('auto'); if (a) a.textContent = t('Auto (expectimax)', 'Auto (expectimax)'); }

// ------------------------------------------------------------------ view
const DIRN = { 0: ['←', 'left'], 1: ['→', 'right'], 2: ['↑', 'up'], 3: ['↓', 'down'] };
function tileCol(v) {
  const l = lg(v);                                    // 1..11
  const pct = Math.min(90, 12 + l * 8);
  const hot = l >= 7;
  return `background:color-mix(in srgb, ${hot ? 'var(--gold)' : 'var(--accent)'} ${pct}%, var(--ground));color:${l >= 3 ? 'var(--ground)' : 'var(--ink)'}`;
}
function render() {
  const b = $('board'); b.replaceChildren();
  for (let i = 0; i < N * N; i++) {
    const cell = document.createElement('div'); cell.className = 'tile' + (grid[i] ? ' on' : '');
    if (grid[i]) { cell.textContent = grid[i]; cell.setAttribute('style', tileCol(grid[i]) + `;font-size:${grid[i] >= 1024 ? 1.4 : grid[i] >= 128 ? 1.7 : 2}rem`); }
    b.appendChild(cell);
  }
  $('score').textContent = score; $('best').textContent = best;
  // hint arrow on the pad
  for (let d = 0; d < 4; d++) { const el = $('pad' + d); if (el) el.classList.toggle('hint', d === hintDir); }
  let msg;
  if (over) msg = t(`Game over — no move left. Best tile ${Math.max(...grid)}.`, `Fine partita — nessuna mossa. Tessera migliore ${Math.max(...grid)}.`);
  else if (won) msg = t('You reached 2048 = 2¹¹! Keep going for more.', 'Hai raggiunto 2048 = 2¹¹! Continua per di più.');
  else if (hintDir >= 0) msg = t(`Expectimax suggests ${DIRN[hintDir][0]} (${DIRN[hintDir][1]}).`, `Expectimax suggerisce ${DIRN[hintDir][0]}.`);
  else msg = t('Slide with the arrow keys or the pad. Reach the 2048 tile.', 'Scorri con le frecce o il tastierino. Raggiungi la tessera 2048.');
  $('event').textContent = msg;
  $('event').className = 'event' + (won ? ' done' : over ? ' over' : '');
}

function words() {
  document.title = t('2048', '2048');
  $('new').textContent = t('New game', 'Nuova partita');
  $('hint').textContent = t('Hint', 'Suggerimento');
  $('auto').textContent = timer ? t('Stop', 'Ferma') : t('Auto (expectimax)', 'Auto (expectimax)');
  $('scorelbl').textContent = t('score', 'punti'); $('bestlbl').textContent = t('best', 'record');
  render();
}

const KEY = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 };
window.addEventListener('keydown', e => { if (e.key in KEY) { e.preventDefault(); stop(); doMove(KEY[e.key]); } });
$('new').onclick = reset;
$('hint').onclick = hint;
$('auto').onclick = auto;
for (let d = 0; d < 4; d++) { const el = $('pad' + d); if (el) el.onclick = () => { stop(); doMove(d); }; }
onLang(words);
reset();
