// 2048 and its variants on one board, played against an EXPECTIMAX computer
// (minimax with chance nodes: a MAX layer over the moves, a CHANCE layer over
// the random spawn). Three things are parametrized from the menu: the SHAPE
// (a square grid with four slides, or a hexagonal board with six), the size,
// and the OPERATOR two or three neighbours merge by (classic doubling,
// Fibonacci, or Triple, the powers of three). The slide is generic — a position
// is a dictionary over the cells, and a move compresses and merges along the
// lines parallel to a direction — so one engine and one search serve every
// combination; only the cells, the directions and the drawing differ by shape.

import { t, onLang } from './i18n.js?v=cde06e9';

const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ operators
const fib = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181];
const fibNext = new Map(fib.slice(0, -1).map((v, i) => [v, fib[i + 1]]));
const isFibPair = (a, b) => (a === 1 && b === 1) || fibNext.get(a) === b || fibNext.get(b) === a;
const OPS = {
  pow2: { group: 2, can: (a, b) => a === b, merge: (a, b) => a + b, kinds: [[2, 0.9], [4, 0.1]], goals: [1024, 2048, 8192], goal: 2048, name: ['×2 (classic)', '×2 (classico)'] },
  fib: { group: 2, can: isFibPair, merge: (a, b) => a + b, kinds: [[1, 0.9], [2, 0.1]], goals: [610, 2584], goal: 2584, name: ['Fibonacci', 'Fibonacci'] },
  tri: { group: 3, can: (a, b) => a === b, merge: a => a * 3, kinds: [[1, 0.9], [3, 0.1]], goals: [27, 81, 243], goal: 81, name: ['×3 (Triple)', '×3 (Triple)'] },
};

// ------------------------------------------------------------------ shapes
const K = c => c[0] + ',' + c[1];
// the lines of a board parallel to a direction, each ordered with the
// destination cell (the far end toward the direction) first
function linesOf(cellset, dir) {
  const inb = (a, b) => cellset.has(a + ',' + b);
  const seen = new Set(), out = [];
  for (const k of cellset) {
    if (seen.has(k)) continue;
    let [a, b] = k.split(',').map(Number);
    while (inb(a - dir[0], b - dir[1])) { a -= dir[0]; b -= dir[1]; }   // back to the -dir end
    const line = [];
    while (inb(a, b)) { const kk = a + ',' + b; line.push(kk); seen.add(kk); a += dir[0]; b += dir[1]; }
    out.push(line.reverse());                                          // dest (far +dir) first
  }
  return out;
}
const SHAPES = {
  square: {
    cells: n => { const c = []; for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) c.push([r, col]); return c; },
    dirs: [{ d: [0, -1], key: 'ArrowLeft', arrow: '←' }, { d: [0, 1], key: 'ArrowRight', arrow: '→' },
           { d: [-1, 0], key: 'ArrowUp', arrow: '↑' }, { d: [1, 0], key: 'ArrowDown', arrow: '↓' }],
    pos: (n, c) => ({ x: c[1] / (n - 1), y: c[0] / (n - 1) }),
    sizes: [['4', '4 × 4'], ['5', '5 × 5'], ['6', '6 × 6']], defSize: 4,
  },
  hex: {
    // a hexagon of radius R in axial coordinates (q, r), s = -q-r
    cells: R => { const c = []; for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) c.push([q, r]); return c; },
    // the six screen directions of the axial moves (checked against pos below):
    // [0,-1] NW, [1,-1] NE, [-1,0] W, [1,0] E, [-1,1] SW, [0,1] SE
    dirs: [{ d: [0, -1], key: 'q', arrow: '↖' }, { d: [1, -1], key: 'w', arrow: '↗' },
           { d: [-1, 0], key: 'a', arrow: '←' }, { d: [1, 0], key: 'd', arrow: '→' },
           { d: [-1, 1], key: 'z', arrow: '↙' }, { d: [0, 1], key: 'x', arrow: '↘' }],
    pos: (R, c) => ({ x: (c[0] + c[1] / 2 + 1.5 * R) / (3 * R), y: (c[1] + R) / (2 * R) }),   // axial -> fractional [0,1]
    sizes: [['2', '19'], ['3', '37'], ['4', '61']], defSize: 2,
  },
};

// ------------------------------------------------------------------ engine
let SH = SHAPES.square, OP = OPS.pow2, SIZE = 4, GOAL = 2048, CELLS = [], CELLSET = new Set(), LINES = [];
function configure() {
  CELLS = SH.cells(SIZE);
  CELLSET = new Set(CELLS.map(K));
  LINES = SH.dirs.map(dd => linesOf(CELLSET, dd.d));
}
function slide(vals) {                                   // array of values along one line, dest first
  const r = vals.filter(x => x); let gain = 0;
  for (let i = 0; i <= r.length - OP.group; i++) {
    if (OP.group === 3) { if (r[i] === r[i + 1] && r[i] === r[i + 2]) { const m = OP.merge(r[i]); r[i] = m; gain += m; r.splice(i + 1, 2); } }
    else if (OP.can(r[i], r[i + 1])) { const m = OP.merge(r[i], r[i + 1]); r[i] = m; gain += m; r.splice(i + 1, 1); }
  }
  while (r.length < vals.length) r.push(0);
  return { r, gain };
}
function move(state, di) {
  const ns = { ...state }; let gain = 0, changed = false;
  for (const line of LINES[di]) {
    const s = slide(line.map(k => ns[k] || 0));
    line.forEach((k, j) => { if ((ns[k] || 0) !== s.r[j]) changed = true; ns[k] = s.r[j]; });
    gain += s.gain;
  }
  return { state: ns, gain, changed };
}
const empties = s => CELLS.filter(c => !s[K(c)]);
function spawn(s) { const e = empties(s); if (e.length) { const kinds = OP.kinds; const v = Math.random() < kinds[0][1] ? kinds[0][0] : kinds[1][0]; s[K(e[Math.floor(Math.random() * e.length)])] = v; } }
const canMove = s => SH.dirs.some((_, di) => move(s, di).changed);

// ------------------------------------------------------------------ expectimax
const lg = v => v ? Math.log2(v) : 0;
function heur(s) {
  let emp = 0, mx = 0, sm = 0;
  for (const c of CELLS) { const v = s[K(c)] || 0; if (!v) emp++; else if (v > mx) mx = v; }
  for (const line of LINES[0]) for (let i = 0; i < line.length - 1; i++) sm -= Math.abs(lg(s[line[i]] || 0) - lg(s[line[i + 1]] || 0));
  return emp * 2.7 + sm * 0.1 + lg(mx);
}
function expecti(s, depth, isMax) {
  if (depth === 0) return heur(s);
  if (isMax) {
    let best = -Infinity;
    for (let di = 0; di < SH.dirs.length; di++) { const m = move(s, di); if (m.changed) best = Math.max(best, expecti(m.state, depth, false)); }
    return best === -Infinity ? heur(s) : best;
  }
  let es = empties(s); if (!es.length) return heur(s);
  if (es.length > 5) es = es.sort(() => Math.random() - 0.5).slice(0, 5);
  let sum = 0, wt = 0;
  for (const c of es) for (const [v, p] of OP.kinds) { const ns = { ...s, [K(c)]: v }; sum += p * expecti(ns, depth - 1, true); wt += p; }
  return sum / wt;
}
function bestMove(s) {
  const depth = empties(s).length > 8 ? 2 : 3;
  let best = -Infinity, bd = -1;
  for (let di = 0; di < SH.dirs.length; di++) { const m = move(s, di); if (!m.changed) continue; const v = expecti(m.state, depth, false); if (v > best) { best = v; bd = di; } }
  return bd;
}

// ------------------------------------------------------------------ play
let state, score, best = 0, won, over, timer = null, hintDir = -1;
function reset() { stop(); state = {}; score = 0; won = false; over = false; spawn(state); spawn(state); hintDir = -1; render(); }
function doMove(di) {
  if (over) return false;
  const m = move(state, di);
  if (!m.changed) return false;
  state = m.state; score += m.gain; if (score > best) best = score;
  if (!won && Object.values(state).includes(GOAL)) won = true;
  spawn(state);
  if (!canMove(state)) over = true;
  hintDir = -1; render();
  return true;
}
function hint() { if (over) return; hintDir = bestMove(state); render(); }
function auto() {
  if (timer) return stop();
  $('auto').textContent = t('Stop', 'Ferma');
  timer = setInterval(() => { const d = bestMove(state); if (d < 0 || !doMove(d)) stop(); }, 130);
}
function stop() { clearInterval(timer); timer = null; const a = $('auto'); if (a) a.textContent = t('Auto (expectimax)', 'Auto (expectimax)'); }

// ------------------------------------------------------------------ view
function tileCol(v) {
  const l = lg(v), top = lg(GOAL);
  const pct = Math.min(90, 12 + (l / Math.max(6, top)) * 80);
  const hot = l >= top * 0.65;
  return `background:color-mix(in srgb, ${hot ? 'var(--gold)' : 'var(--accent)'} ${pct}%, var(--ground));color:${l >= top * 0.28 ? 'var(--ground)' : 'var(--ink)'}`;
}
function render() {
  const b = $('board'); b.replaceChildren();
  b.className = 'board2048 ' + (SH === SHAPES.hex ? 'hexboard' : '');
  const hex = SH === SHAPES.hex;
  b.style.setProperty('--n', SIZE);
  if (!hex) b.style.gridTemplateColumns = `repeat(${SIZE}, 1fr)`;
  for (const c of CELLS) {
    const v = state[K(c)] || 0;
    const cell = document.createElement('div'); cell.className = (hex ? 'htile' : 'tile') + (v ? ' on' : '');
    if (hex) {
      // pointy-top tessellation: columns a tile-width apart (no overlap), rows at
      // three quarters of the height so the hexagons interlock, centred vertically
      const span = 1 / (2 * SIZE + 1), rowH = span * 0.75, vOff = (1 - ((2 * SIZE) * rowH + span)) / 2;
      cell.style.left = ((c[0] + c[1] / 2 + SIZE) * span * 100) + '%';
      cell.style.top = (((c[1] + SIZE) * rowH + vOff) * 100) + '%';
      cell.style.width = (span * 100) + '%';
    }
    // the digits are a share of the tile, not of the screen (the board is a
    // size container): 40% of its width for one or two digits, less for more
    if (v) { cell.textContent = v; const n = String(v).length, share = n <= 2 ? 0.4 : n === 3 ? 0.32 : n === 4 ? 0.26 : 0.21;
      const tileShare = hex ? 1 / (2 * SIZE + 1) : 1 / SIZE;
      cell.setAttribute('style', (cell.getAttribute('style') || '') + ';' + tileCol(v) + `;font-size:${(share * tileShare * 100).toFixed(2)}cqi`); }
    b.appendChild(cell);
  }
  $('score').textContent = score; $('best').textContent = best;
  const dirs = SH.dirs;
  $('pad').querySelectorAll('button').forEach((el, i) => el.classList.toggle('hint', i === hintDir));
  let msg;
  if (over) msg = t(`Game over: no move left. Best tile ${Math.max(0, ...Object.values(state))}.`, `Fine partita: nessuna mossa possibile. Tessera migliore ${Math.max(0, ...Object.values(state))}.`);
  else if (won) msg = t(`You reached ${GOAL}! Keep going for more.`, `Hai raggiunto ${GOAL}! Continua per andare oltre.`);
  else if (hintDir >= 0) msg = t(`Expectimax suggests ${dirs[hintDir].arrow}.`, `Expectimax suggerisce ${dirs[hintDir].arrow}.`);
  else msg = hex ? t(`Slide with Q W A D Z X or the pad. Reach the ${GOAL} tile.`, `Scorri con Q W A D Z X o il tastierino. Raggiungi la tessera ${GOAL}.`)
    : t(`Slide with the arrow keys or the pad. Reach the ${GOAL} tile.`, `Scorri con le frecce o il tastierino. Raggiungi la tessera ${GOAL}.`);
  $('event').textContent = msg;
  $('event').className = 'event' + (won ? ' done' : over ? ' over' : '');
}

// the direction pad: four around a cross for the square, six for the hex
function buildPad() {
  const pad = $('pad'); pad.replaceChildren();
  pad.className = 'pad ' + (SH === SHAPES.hex ? 'hexpad' : '');
  const lay = SH === SHAPES.hex
    ? [[0, '1 / 1'], [1, '1 / 3'], [2, '2 / 1'], [3, '2 / 3'], [4, '3 / 1'], [5, '3 / 3']]   // NW NE / W E / SW SE
    : [[2, '1 / 2'], [0, '2 / 1'], [3, '2 / 2'], [1, '2 / 3']];
  for (const [di, area] of lay) {
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = SH.dirs[di].arrow;
    btn.style.gridArea = area; btn.onclick = () => { stop(); doMove(di); };
    pad.appendChild(btn);
  }
}

function setGoals() {
  const sel = $('goal'); sel.replaceChildren();
  for (const g of OP.goals) { const o = document.createElement('option'); o.value = g; o.textContent = g; if (g === OP.goal) o.selected = true; sel.appendChild(o); }
  GOAL = OP.goal;
}
function setSizes() {
  const sel = $('size'); sel.replaceChildren();
  for (const [v, lab] of SH.sizes) { const o = document.createElement('option'); o.value = v; o.textContent = lab; sel.appendChild(o); }
  SIZE = SH.defSize; sel.value = SIZE;
}
function apply() {
  SH = SHAPES[$('shape').value]; OP = OPS[$('op').value];
  setSizes(); SIZE = +$('size').value; setGoals();
  configure(); buildPad(); reset();
}

function words() {
  document.title = '2048';
  $('new').textContent = t('New game', 'Nuova partita');
  $('hint').textContent = t('Hint', 'Suggerimento');
  $('auto').textContent = timer ? t('Stop', 'Ferma') : t('Auto (expectimax)', 'Auto (expectimax)');
  $('shapelab').textContent = t('shape', 'forma'); $('oplab').textContent = t('rule', 'regola');
  $('sizelab').textContent = t('size', 'dimensione'); $('goallab').textContent = t('goal', 'obiettivo');
  [...$('shape').options].forEach(o => o.textContent = o.value === 'square' ? t('square', 'quadrata') : t('hexagonal', 'esagonale'));
  [...$('op').options].forEach(o => o.textContent = OPS[o.value].name[t('en', 'it') === 'en' ? 0 : 1]);
  if (state) render();
}

window.addEventListener('keydown', e => {
  const i = SH.dirs.findIndex(d => d.key === e.key || d.key === e.key.toLowerCase());
  if (i >= 0) { e.preventDefault(); stop(); doMove(i); }
});
$('new').onclick = reset;
$('hint').onclick = hint;
$('auto').onclick = auto;
$('shape').onchange = apply;
$('op').onchange = apply;
$('size').onchange = () => { SIZE = +$('size').value; configure(); reset(); };
$('goal').onchange = () => { GOAL = +$('goal').value; render(); };
onLang(words);
setSizes(); setGoals(); configure(); buildPad(); reset(); words();
