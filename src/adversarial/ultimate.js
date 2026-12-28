// Ultimate tic-tac-toe, played live against a Monte Carlo tree search, added to
// the tic-tac-toe scene as a second mode beside the solver comparison. The
// meta-board is n×n small boards of n×n cells; a small board is won by n in a
// row and claims its square on the meta-board, which is won the same way. The
// cell you play in SENDS the opponent to the small board of that position; if
// that board is already won or full the move is free (Wikipedia: Ultimate
// tic-tac-toe). You are X and move first (free choice); the search is O. n is
// 3 (the classic game) or 4. The rules live here, generic over actions/result/
// terminal/utility, so the self-contained MCTS below plays any n.

import { t, onLang } from '../i18n.js?v=1b271ff';

// ---------------------------------------------------------------- rules
function linesOf(n) {
  const L = [];
  for (let r = 0; r < n; r++) L.push(Array.from({ length: n }, (_, c) => r * n + c));   // rows
  for (let c = 0; c < n; c++) L.push(Array.from({ length: n }, (_, r) => r * n + c));   // cols
  L.push(Array.from({ length: n }, (_, i) => i * n + i));                               // main diag
  L.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));                     // anti diag
  return L;
}
// winner of an n×n grid (cells 'X'/'O'/null, or the meta-board with 'draw'): a
// player with a full line, else 'draw' if full, else null
function gridWinner(cells, lines) {
  for (const ln of lines) { const a = cells[ln[0]]; if (a === 'X' || a === 'O') { let all = true; for (const i of ln) if (cells[i] !== a) { all = false; break; } if (all) return a; } }
  return cells.every(c => c !== null) ? 'draw' : null;
}

export function makeU(n) {
  const S = n * n, lines = linesOf(n);
  const g = { n, S, lines };
  g.initial = { boards: Array.from({ length: S }, () => Array(S).fill(null)), big: Array(S).fill(null), to: 'X', forced: null, winner: null };
  return g;
}
export const playable = (g, s, b) => s.big[b] === null;                 // a small board one may still move in
export function actions(g, s) {
  if (s.winner) return [];
  const out = [];
  const boards = (s.forced !== null && playable(g, s, s.forced)) ? [s.forced] : [...Array(g.S).keys()].filter(b => playable(g, s, b));
  for (const b of boards) for (let c = 0; c < g.S; c++) if (s.boards[b][c] === null) out.push({ b, c });
  return out;
}
export function result(g, s, m) {
  const boards = s.boards.map(bd => bd.slice()), big = s.big.slice();
  boards[m.b][m.c] = s.to;
  const w = gridWinner(boards[m.b], g.lines);
  if (w) big[m.b] = w;                                                   // 'X'/'O'/'draw'
  const winner = gridWinner(big, g.lines);
  const forced = big[m.c] === null ? m.c : null;                        // the cell sends to that board, unless it is done
  return { boards, big, to: s.to === 'X' ? 'O' : 'X', forced, winner: winner === 'draw' ? 'draw' : winner };
}
export const terminal = s => s.winner !== null;
export const utility = (s, p) => s.winner === 'draw' || s.winner === null ? 0 : (s.winner === p ? 1 : -1);

// ---------------------------------------------------------------- MCTS
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function argmax(xs, f) { let best = null, bv = -Infinity; for (const x of xs) { const v = f(x); if (v > bv) { bv = v; best = x; } } return best; }
function mcts(g, s, N, rng) {
  const node = (state, parent) => ({ state, parent, U: 0, N: 0, kids: null });
  const ucb = n => n.N === 0 ? Infinity : n.U / n.N + 1.4 * Math.sqrt(Math.log(n.parent.N) / n.N);
  const select = n => { while (n.kids && n.kids.length) n = argmax(n.kids, k => ucb(k)); return n; };
  const expand = n => { if (!n.kids && !terminal(n.state)) { n.kids = actions(g, n.state).map(a => node(result(g, n.state, a), n)); } return n.kids && n.kids.length ? select(n) : n; };
  const simulate = st => { const me = st.to; let guard = g.S * g.S; while (!terminal(st) && guard-- > 0) { const a = actions(g, st); st = result(g, st, a[Math.floor(rng() * a.length)]); } return -utility(st, me); };
  const backup = (n, u) => { while (n) { if (u > 0) n.U += u; n.N += 1; n = n.parent; u = -u; } };
  const root = node(s, null); root.kids = actions(g, s).map(a => node(result(g, s, a), root));
  for (let i = 0; i < N; i++) { const leaf = select(root), child = expand(leaf); backup(child, simulate(child.state)); }
  const acts = actions(g, s);
  let bi = 0, bn = -1; root.kids.forEach((k, i) => { if (k.N > bn) { bn = k.N; bi = i; } });
  return acts[bi];
}

// ---------------------------------------------------------------- view
const $ = id => document.getElementById(id);
let G, S, N = 1500, busy = false;

function newGame(n) { G = makeU(n); S = G.initial; busy = false; render(); }

function cellClick(b, c) {
  if (busy || S.winner || S.to !== 'X') return;
  if (!actions(G, S).some(a => a.b === b && a.c === c)) return;
  S = result(G, S, { b, c }); render();
  if (!S.winner && S.to === 'O') aiMove();
}
function aiMove() {
  busy = true; status();
  setTimeout(() => {                       // yield so the "thinking" line shows
    const m = mcts(G, S, N, mulberry((Date.now() & 0xffff) | 1));
    S = result(G, S, m); busy = false; render();
  }, 30);
}

function render() {
  const n = G.n, board = $('umeta');
  // the cell in focus is rebuilt with the board: the focus goes back to it,
  // or to the first cell open to a move, or to the board while the search
  // thinks
  const f = document.activeElement, had = f === board || board.contains(f),
        fb = had && f.dataset.b !== undefined ? +f.dataset.b : -1, fc = fb < 0 ? -1 : +f.dataset.c;
  board.replaceChildren();
  board.style.setProperty('--n', n);
  const allow = new Set(S.winner ? [] : (S.forced !== null && playable(G, S, S.forced) ? [S.forced] : [...Array(G.S).keys()].filter(b => playable(G, S, b))));
  for (let b = 0; b < G.S; b++) {
    const sb = document.createElement('div'); sb.className = 'usb';
    if (S.big[b] === 'X') sb.classList.add('won', 'x');
    else if (S.big[b] === 'O') sb.classList.add('won', 'o');
    else if (S.big[b] === 'draw') sb.classList.add('draw');
    else if (allow.has(b) && S.to === 'X' && !busy) sb.classList.add('live');
    sb.style.setProperty('--n', n);
    sb.setAttribute('role', 'group');
    sb.setAttribute('aria-label', t(`board ${b + 1}`, `tavola ${b + 1}`) +
      (S.big[b] === 'X' || S.big[b] === 'O' ? t(`, won by ${S.big[b]}`, `, vinta da ${S.big[b]}`) : S.big[b] === 'draw' ? t(', drawn', ', patta') : ''));
    for (let c = 0; c < G.S; c++) {
      const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'uc';
      const v = S.boards[b][c];
      cell.dataset.b = b; cell.dataset.c = c;
      cell.setAttribute('aria-label', t(`board ${b + 1}, cell ${c + 1}, `, `tavola ${b + 1}, casella ${c + 1}, `) + (v || t('empty', 'vuota')));
      if (v) {
        cell.classList.add(v === 'X' ? 'x' : 'o'); cell.disabled = true;
        const g = document.createElement('span'); g.setAttribute('aria-hidden', 'true'); g.textContent = v === 'X' ? '✕' : '○'; cell.appendChild(g);
      }
      else if (allow.has(b) && S.to === 'X' && !busy) { cell.onclick = () => cellClick(b, c); }
      else cell.disabled = true;
      sb.appendChild(cell);
    }
    if (S.big[b] === 'X' || S.big[b] === 'O') { const badge = document.createElement('span'); badge.className = 'ubadge'; badge.setAttribute('aria-hidden', 'true'); badge.textContent = S.big[b] === 'X' ? '✕' : '○'; sb.appendChild(badge); }
    board.appendChild(sb);
  }
  if (had) {
    const same = board.querySelector(`.uc[data-b="${fb}"][data-c="${fc}"]:not(:disabled)`),
          open = board.querySelector('.uc:not(:disabled)');
    if (!board.hasAttribute('tabindex')) board.tabIndex = -1;
    (same || open || board).focus({ preventScroll: true });
  }
  status();
}
function status() {
  const el = $('ustatus');
  if (S.winner === 'X') el.textContent = t('You win: three boards in a row.', 'Hai vinto: tre tavole in fila.');
  else if (S.winner === 'O') el.textContent = t('The search wins: three boards in a row.', 'Vince la ricerca: tre tavole in fila.');
  else if (S.winner === 'draw') el.textContent = t('A draw.', 'Pareggio.');
  else if (busy) el.textContent = t('The search is thinking…', 'La ricerca sta pensando…');
  else if (S.to === 'X') el.textContent = S.forced !== null && playable(G, S, S.forced)
    ? t('Your move, in the highlighted board.', 'Tocca a te, nella tavola evidenziata.')
    : t('Your move, in any highlighted board (free).', 'Tocca a te, in una tavola evidenziata (libera).');
  el.className = 'ustatus' + (S.winner === 'X' ? ' win' : S.winner === 'O' ? ' lose' : '');
}

function words() {
  $('u-new').textContent = t('New game', 'Nuova partita');
  $('umeta').setAttribute('aria-label', t('ultimate tic-tac-toe', 'tris ultimate'));
  $('u-nlab').textContent = t('board', 'tavola');
  $('u-dlab').textContent = t('search', 'ricerca');
  [...$('u-diff').options].forEach(o => { if (o.value === '400') o.textContent = t('easy', 'facile'); if (o.value === '1500') o.textContent = t('medium', 'media'); if (o.value === '4000') o.textContent = t('hard', 'difficile'); });
  if (G) render();
}

export function mountUltimate() {
  $('u-new').onclick = () => newGame(+$('u-size').value);
  $('u-size').onchange = () => newGame(+$('u-size').value);
  $('u-diff').onchange = () => { N = +$('u-diff').value; };
  N = +$('u-diff').value;
  newGame(+$('u-size').value);
  onLang(words); words();
}
