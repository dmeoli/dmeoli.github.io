// 2048 and its square-grid variants on one board, played against an EXPECTIMAX
// computer (minimax with chance nodes: a MAX layer over the four slides and a
// CHANCE layer averaging over the random spawn). Parametrized by the OPERATOR —
// the rule two (or three) neighbours merge by — the grid side n, and the goal
// tile. Three operators ship: the classic doubling (two equal tiles make their
// sum), Fibonacci (two consecutive Fibonacci numbers make the next, reaching
// 2584), and Triple (three equal tiles make their triple, the powers of three).
// The search and its heuristic (empty cells, a monotone gradient, the largest
// tile in a corner) are generic, so the computer plays every variant.

import { t, onLang } from './i18n.js';

const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ operators
// the Fibonacci numbers of the 2584 variant, the sequence 1, 1, 2, 3, 5, ...; the
// two 1s are consecutive, so a pair of 1s merges into 2, and every other merge is
// of two consecutive values (1+2=3, 2+3=5, ...)
const fib = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181];
const fibNext = new Map(fib.slice(0, -1).map((v, i) => [v, fib[i + 1]]));
const isFibPair = (a, b) => (a === 1 && b === 1) || fibNext.get(a) === b || fibNext.get(b) === a;
const OPS = {
  pow2: { group: 2, can: (a, b) => a === b, merge: (a, b) => a + b, spawn: () => Math.random() < 0.9 ? 2 : 4, goals: [1024, 2048, 8192], goal: 2048, name: ['×2 (classic)', '×2 (classico)'] },
  fib: { group: 2, can: isFibPair, merge: (a, b) => a + b, spawn: () => Math.random() < 0.9 ? 1 : 2, goals: [610, 2584], goal: 2584, name: ['Fibonacci', 'Fibonacci'] },
  tri: { group: 3, can: (a, b) => a === b, merge: a => a * 3, spawn: () => Math.random() < 0.9 ? 1 : 3, goals: [27, 81, 243], goal: 81, name: ['×3 (Triple)', '×3 (Triple)'] },
};
let OP = OPS.pow2, N = 4, GOAL = 2048;

// ------------------------------------------------------------------ rules
let grid, score, best = 0, won, over, timer = null, hintDir = -1;
const empties = g => { const e = []; for (let i = 0; i < N * N; i++) if (!g[i]) e.push(i); return e; };
function spawn(g) { const e = empties(g); if (e.length) g[e[Math.floor(Math.random() * e.length)]] = OP.spawn(); }
function slide(line) {
  const r = line.filter(x => x); let gain = 0;
  for (let i = 0; i <= r.length - OP.group; i++) {
    if (OP.group === 3) { if (r[i] === r[i + 1] && r[i] === r[i + 2]) { const m = OP.merge(r[i]); r[i] = m; gain += m; r.splice(i + 1, 2); } }
    else if (OP.can(r[i], r[i + 1])) { const m = OP.merge(r[i], r[i + 1]); r[i] = m; gain += m; r.splice(i + 1, 1); }
  }
  while (r.length < N) r.push(0);
  return { r, gain };
}
function move(g, dir) {                                     // 0 left, 1 right, 2 up, 3 down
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
  // the two kinds of tile that can spawn, with their odds
  const kinds = OP === OPS.pow2 ? [[2, 0.9], [4, 0.1]] : OP === OPS.fib ? [[1, 0.9], [2, 0.1]] : [[1, 0.9], [3, 0.1]];
  let sum = 0, wt = 0;
  for (const i of es) for (const [v, p] of kinds) { const ng = g.slice(); ng[i] = v; sum += p * expecti(ng, depth - 1, true); wt += p; }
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
  if (!won && grid.includes(GOAL)) won = true;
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
  const l = lg(v), top = lg(GOAL);
  const pct = Math.min(90, 12 + (l / Math.max(6, top)) * 80);
  const hot = l >= top * 0.65;
  return `background:color-mix(in srgb, ${hot ? 'var(--gold)' : 'var(--accent)'} ${pct}%, var(--ground));color:${l >= top * 0.28 ? 'var(--ground)' : 'var(--ink)'}`;
}
function render() {
  const b = $('board'); b.replaceChildren(); b.style.setProperty('--n', N);
  for (let i = 0; i < N * N; i++) {
    const cell = document.createElement('div'); cell.className = 'tile' + (grid[i] ? ' on' : '');
    if (grid[i]) { cell.textContent = grid[i]; const sz = grid[i] >= 1000 ? 1.3 : grid[i] >= 100 ? 1.6 : 1.9; cell.setAttribute('style', tileCol(grid[i]) + `;font-size:clamp(.7rem, ${sz / N * 4}vw + .3rem, ${sz}rem)`); }
    b.appendChild(cell);
  }
  $('score').textContent = score; $('best').textContent = best;
  for (let d = 0; d < 4; d++) { const el = $('pad' + d); if (el) el.classList.toggle('hint', d === hintDir); }
  let msg;
  if (over) msg = t(`Game over — no move left. Best tile ${Math.max(...grid)}.`, `Fine partita — nessuna mossa. Tessera migliore ${Math.max(...grid)}.`);
  else if (won) msg = t(`You reached ${GOAL}! Keep going for more.`, `Hai raggiunto ${GOAL}! Continua per di più.`);
  else if (hintDir >= 0) msg = t(`Expectimax suggests ${DIRN[hintDir][0]} (${DIRN[hintDir][1]}).`, `Expectimax suggerisce ${DIRN[hintDir][0]}.`);
  else msg = t(`Slide with the arrow keys or the pad. Reach the ${GOAL} tile.`, `Scorri con le frecce o il tastierino. Raggiungi la tessera ${GOAL}.`);
  $('event').textContent = msg;
  $('event').className = 'event' + (won ? ' done' : over ? ' over' : '');
}

function setGoals() {
  const sel = $('goal'); sel.replaceChildren();
  for (const g of OP.goals) { const o = document.createElement('option'); o.value = g; o.textContent = g; if (g === OP.goal) o.selected = true; sel.appendChild(o); }
  GOAL = OP.goal;
}
function words() {
  document.title = '2048';
  $('new').textContent = t('New game', 'Nuova partita');
  $('hint').textContent = t('Hint', 'Suggerimento');
  $('auto').textContent = timer ? t('Stop', 'Ferma') : t('Auto (expectimax)', 'Auto (expectimax)');
  $('oplab').textContent = t('rule', 'regola'); $('sizelab').textContent = t('grid', 'griglia'); $('goallab').textContent = t('goal', 'obiettivo');
  [...$('op').options].forEach(o => { o.textContent = OPS[o.value].name[t('en', 'it') === 'en' ? 0 : 1]; });
  render();
}

function apply() {
  OP = OPS[$('op').value]; N = +$('size').value; setGoals(); reset();
}

const KEY = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 };
window.addEventListener('keydown', e => { if (e.key in KEY) { e.preventDefault(); stop(); doMove(KEY[e.key]); } });
$('new').onclick = reset;
$('hint').onclick = hint;
$('auto').onclick = auto;
$('op').onchange = apply;
$('size').onchange = apply;
$('goal').onchange = () => { GOAL = +$('goal').value; render(); };
for (let d = 0; d < 4; d++) { const el = $('pad' + d); if (el) el.onclick = () => { stop(); doMove(d); }; }
onLang(words);
setGoals();
reset();
words();
