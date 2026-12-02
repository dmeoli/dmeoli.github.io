// Minesweeper with the logic shown. Each revealed number is a constraint on the
// mines among its hidden neighbours; together they form a propositional formula.
// A hidden cell is provably safe when the constraints plus "this cell is a mine"
// are unsatisfiable, and provably mined when the constraints plus "this cell is
// not a mine" are unsatisfiable; the engine is aima-javascript's dpllSatisfiable.
// Where logic cannot decide, the consistent layouts give a mine probability. The
// constraints split into connected components, so each satisfiability test and
// each enumeration stays small.

import { t, onLang } from './i18n.js';
import { dpllSatisfiable } from './aima-js/logic.js';

const $ = id => document.getElementById(id);
const LEVELS = {
  easy: { en: 'easy (9×9, 10)', it: 'facile (9×9, 10)', n: 9, mines: 10 },
  medium: { en: 'medium (12×12, 24)', it: 'medio (12×12, 24)', n: 12, mines: 24 },
  hard: { en: 'hard (16×16, 45)', it: 'difficile (16×16, 45)', n: 16, mines: 45 },
};

let N, MINES, mine, open, flag, placed, dead, won, boom, logic = {}, engineOn = true;
const key = (r, c) => r + 'x' + c;
const V = (r, c) => 'M' + r + 'x' + c;

function neighbors(r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < N && nc >= 0 && nc < N) out.push([nr, nc]);
  }
  return out;
}
const number = (r, c) => neighbors(r, c).filter(([a, b]) => mine[a][b]).length;

function reset() {
  const lv = LEVELS[$('level').value]; N = lv.n; MINES = lv.mines;
  mine = Array.from({ length: N }, () => Array(N).fill(false));
  open = Array.from({ length: N }, () => Array(N).fill(false));
  flag = Array.from({ length: N }, () => Array(N).fill(false));
  placed = false; dead = false; won = false; boom = null; logic = {};
  render();
}

// place the mines after the first click, away from it and its neighbours
function place(sr, sc) {
  const safe = new Set([key(sr, sc), ...neighbors(sr, sc).map(([r, c]) => key(r, c))]);
  const cells = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!safe.has(key(r, c))) cells.push([r, c]);
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  cells.slice(0, Math.min(MINES, cells.length)).forEach(([r, c]) => mine[r][c] = true);
  placed = true;
}

function reveal(r, c) {
  if (dead || won || open[r][c] || flag[r][c]) return;
  if (!placed) place(r, c);
  if (mine[r][c]) { dead = true; boom = key(r, c); render(); return; }
  // flood fill the zeros
  const stack = [[r, c]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (open[a][b] || flag[a][b]) continue;
    open[a][b] = true;
    if (number(a, b) === 0) for (const [na, nb] of neighbors(a, b)) if (!open[na][nb]) stack.push([na, nb]);
  }
  checkWin(); render();
}
function toggleFlag(r, c) { if (dead || won || open[r][c]) return; flag[r][c] = !flag[r][c]; render(); }
function checkWin() {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!mine[r][c] && !open[r][c]) return;
  won = true;
}

// ------------------------------------------------------------------ logic
function combos(arr, k) {
  if (k < 0 || k > arr.length) return [];
  if (k === 0) return [[]];
  const out = [];
  (function rec(start, acc) {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  })(0, []);
  return out;
}
// clauses for "exactly k of vars are true"
function exactlyK(vars, k) {
  const n = vars.length, cl = [];
  for (const s of combos(vars, k + 1)) cl.push('(' + s.map(v => '~' + v).join(' | ') + ')');      // at most k
  for (const s of combos(vars, n - k + 1)) cl.push('(' + s.map(v => v).join(' | ') + ')');          // at least k
  return cl;
}
const sat = s => dpllSatisfiable(s) !== false;

// exact mine probability by enumerating the consistent layouts of a component
function enumerate(vars, cons) {
  const n = vars.length; if (n > 20) return null;
  const cnt = Array(n).fill(0); let models = 0;
  for (let m = 0; m < (1 << n); m++) {
    let ok = true;
    for (const con of cons) { let s = 0; for (const i of con.idx) s += (m >> i) & 1; if (s !== con.k) { ok = false; break; } }
    if (ok) { models++; for (let i = 0; i < n; i++) if ((m >> i) & 1) cnt[i]++; }
  }
  return models ? cnt.map(x => x / models) : null;
}

function computeLogic() {
  logic = {};
  // constraints: each open numbered cell, its hidden (unopened) neighbours and the count
  const cons = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!open[r][c]) continue;
    const k = number(r, c); if (k === 0) continue;
    const H = neighbors(r, c).filter(([a, b]) => !open[a][b]);
    if (H.length) cons.push({ cells: H, vars: H.map(([a, b]) => V(a, b)), k });
  }
  if (!cons.length) return;
  // union-find the variables that share a constraint
  const parent = {}; const find = x => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  for (const con of cons) for (const v of con.vars) if (!(v in parent)) parent[v] = v;
  for (const con of cons) for (let i = 1; i < con.vars.length; i++) parent[find(con.vars[i])] = find(con.vars[0]);
  // group constraints and vars by component
  const comps = {};
  for (const con of cons) { const r = find(con.vars[0]); (comps[r] ||= { cons: [], vs: new Set() }); comps[r].cons.push(con); con.vars.forEach(v => comps[r].vs.add(v)); }
  const pos = {};  // var name -> [r,c]
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) pos[V(r, c)] = [r, c];
  for (const g of Object.values(comps)) {
    const vars = [...g.vs];
    const kb = g.cons.flatMap(con => exactlyK(con.vars, con.k)).join(' & ');
    const idxOf = Object.fromEntries(vars.map((v, i) => [v, i]));
    const probs = enumerate(vars, g.cons.map(con => ({ idx: con.vars.map(v => idxOf[v]), k: con.k })));
    vars.forEach((v, i) => {
      const [r, c] = pos[v];
      if (flag[r][c]) return;                               // the player already marked it
      const safe = !sat(kb + ' & ' + v);
      const mn = safe ? false : !sat(kb + ' & ~' + v);
      logic[key(r, c)] = { safe, mine: mn, prob: probs ? probs[i] : null };
    });
  }
}

// the constraints as logic: each open number is "exactly k of its hidden
// neighbours are mines"; shown one per line, never wrapped
function renderKB() {
  const kb = $('kb'); if (!kb) return; kb.replaceChildren();
  const h = document.createElement('h4');
  h.textContent = t('The constraints (each number: how many of its hidden neighbours are mines)',
    'I vincoli (ogni numero: quante delle sue caselle coperte vicine sono mine)');
  kb.appendChild(h);
  const wrap = document.createElement('div'); wrap.className = 'cons';
  const cons = [];
  if (placed && !dead && !won) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (!open[r][c]) continue;
    const k = number(r, c); if (k === 0) continue;
    const H = neighbors(r, c).filter(([a, b]) => !open[a][b]);
    if (H.length) cons.push({ k, H });
  }
  if (!cons.length) {
    const n = document.createElement('span'); n.className = 'none';
    n.textContent = t('open cells to reveal numbers, and their constraints appear here',
      'apri caselle per scoprire i numeri, e qui compaiono i loro vincoli');
    wrap.appendChild(n);
  }
  cons.forEach(c => {
    const d = document.createElement('div'); d.className = 'con';
    const list = c.H.map(([a, b]) => `m(${a + 1},${b + 1})`).join(', ');
    d.innerHTML = t(`<b>exactly ${c.k}</b> of { ${list} }`, `<b>esattamente ${c.k}</b> di { ${list} }`);
    wrap.appendChild(d);
  });
  kb.appendChild(wrap);
}

// ------------------------------------------------------------------ render
function render() {
  renderKB();
  if (engineOn && placed && !dead && !won) computeLogic(); else logic = {};
  const g = $('grid'); g.replaceChildren();
  g.style.gridTemplateColumns = `repeat(${N}, 34px)`;
  let flags = 0, safeMoves = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const d = document.createElement('div'); d.className = 'cell';
    if (flag[r][c]) flags++;
    if (open[r][c]) {
      d.classList.add('open');
      const n = number(r, c); if (n > 0) { d.textContent = n; d.classList.add('n' + n); }
    } else if (dead && mine[r][c]) {
      d.classList.add('mine'); d.textContent = '✶';
      if (boom === key(r, c)) d.classList.add('boom');
    } else {
      if (flag[r][c]) d.innerHTML = '<span class="flag">⚑</span>';
      const L = logic[key(r, c)];
      if (L && !flag[r][c]) {
        if (L.safe) { d.classList.add('safe'); safeMoves++; }
        else if (L.mine) d.classList.add('mustmine');
        else if (L.prob != null) { const b = document.createElement('span'); b.className = 'prob'; b.textContent = Math.round(L.prob * 100); d.appendChild(b); }
      }
      d.addEventListener('click', () => reveal(r, c));
      d.addEventListener('contextmenu', e => { e.preventDefault(); toggleFlag(r, c); });
    }
    g.appendChild(d);
  }
  $('mc').textContent = MINES;
  $('fc').textContent = flags;
  $('sc').textContent = (dead || won) ? '—' : safeMoves;
  $('status').textContent = dead ? t('Boom.', 'Bum.') : won ? t('Cleared!', 'Risolto!') : t('Playing', 'In gioco');
  $('status').style.color = dead ? '#b03a54' : won ? '#3f7d4e' : 'var(--accent)';
  $('event').textContent = dead
    ? t('You opened a mine. Press New game.', 'Hai aperto una mina. Premi Nuova partita.')
    : won ? t('Every safe cell is open.', 'Ogni casella sicura è aperta.')
    : !placed ? t('Click any cell to start; the first click is always safe.', 'Clicca una casella per iniziare; il primo clic è sempre sicuro.')
    : engineOn ? (safeMoves ? t(`The engine proves ${safeMoves} cell(s) safe (green) right now.`, `Il motore dimostra ${safeMoves} casella/e sicura/e (verde) adesso.`)
                            : t('No cell is certain now: open the lowest mine probability, or flag a red ring.', 'Nessuna casella è certa ora: apri la probabilità più bassa, o segna un anello rosso.'))
    : t('Engine hints are off: you are on your own.', 'Aiuti del motore spenti: te la vedi da solo.');
  $('info').textContent = t('Right-click flags a mine. The green frames and red rings are what logic proves; the numbers are mine probabilities where it cannot.',
    'Il clic destro mette una bandierina. Le cornici verdi e gli anelli rossi sono ciò che la logica dimostra; i numeri sono probabilità di mina dove non riesce.');
}

function hint() {
  if (dead || won) return;
  if (!placed) { reveal(Math.floor(N / 2), Math.floor(N / 2)); return; }
  const prev = engineOn; engineOn = true; computeLogic(); engineOn = prev;
  let best = null;
  for (const [k, L] of Object.entries(logic)) if (L.safe) { const [r, c] = k.split('x').map(Number); best = [r, c]; break; }
  if (best) { reveal(best[0], best[1]); return; }
  // no certainty: name the lowest mine probability
  let lo = null;
  for (const L of Object.values(logic)) if (L.prob != null && (lo === null || L.prob < lo)) lo = L.prob;
  $('event').textContent = lo != null
    ? t(`No certain move. The safest gamble is a cell at ${Math.round(lo * 100)}% mine probability.`, `Nessuna mossa certa. L'azzardo più sicuro è una casella al ${Math.round(lo * 100)}% di probabilità di mina.`)
    : t('No constraints yet: open any cell.', 'Ancora nessun vincolo: apri una casella qualsiasi.');
}

function words() {
  document.title = t('Logical minesweeper', 'Campo minato logico');
  for (const o of $('level').options) o.textContent = t(LEVELS[o.value].en, LEVELS[o.value].it);
  $('newgame').textContent = t('New game', 'Nuova partita');
  $('hint').textContent = t('Safe move', 'Mossa sicura');
}

for (const k in LEVELS) $('level').append(new Option(LEVELS[k].en, k));
words();
onLang(() => { words(); render(); });
$('level').onchange = reset;
$('newgame').onclick = reset;
$('hint').onclick = hint;
$('engine').onchange = e => { engineOn = e.target.checked; render(); };

reset();
