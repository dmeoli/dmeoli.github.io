// Knights and knaves: a knight always tells the truth, a knave always lies. Each
// islander i makes a claim with content S, so the claim is true exactly when i is
// a knight: K_i <=> S. The knowledge base is the conjunction over all islanders,
// and aima-javascript's dpllSatisfiable finds the one assignment that satisfies
// it; each type is forced because assuming the opposite is unsatisfiable.

import { t, onLang } from './i18n.js';
import { dpllSatisfiable } from './aima-js/logic.js';

const $ = id => document.getElementById(id);
const NAMES = ['Ada', 'Bruno', 'Carla', 'Dario'];
const Kv = i => 'K' + 'abcd'[i];
const rnd = n => Math.floor(Math.random() * n);

const LEVELS = { two: { en: '2 islanders', it: '2 isolani', n: 2 }, three: { en: '3 islanders', it: '3 isolani', n: 3 } };

// a statement by speaker s: {cstr (for the KB), cfn (truth of the content under
// an assignment a), en/it (the words)}
function makeStatement(s, n) {
  const others = [...Array(n).keys()].filter(x => x !== s);
  const j = others[rnd(others.length)];
  const nm = k => NAMES[k];
  const types = [
    { cstr: Kv(j), cfn: a => a[j], en: `${nm(j)} is a knight`, it: `${nm(j)} è un cavaliere` },
    { cstr: '~' + Kv(j), cfn: a => !a[j], en: `${nm(j)} is a knave`, it: `${nm(j)} è un furfante` },
    { cstr: '(' + Kv(s) + ' <=> ' + Kv(j) + ')', cfn: a => a[s] === a[j], en: `${nm(j)} and I are the same type`, it: `io e ${nm(j)} siamo dello stesso tipo` },
    { cstr: '~(' + Kv(s) + ' <=> ' + Kv(j) + ')', cfn: a => a[s] !== a[j], en: `${nm(j)} and I are of different types`, it: `io e ${nm(j)} siamo di tipo diverso` },
    { cstr: '(' + [...Array(n).keys()].map(x => '~' + Kv(x)).join(' | ') + ')', cfn: a => a.some(x => !x), en: 'at least one of us is a knave', it: 'almeno uno di noi è un furfante' },
  ];
  return { ...types[rnd(types.length)], s, j };
}

let N, stmts, guess, solved, sol, anim = [];
const clearAnim = () => { anim.forEach(clearTimeout); anim = []; };
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// the statement contents as logic, variables shown as K(Name) and ~&|<=> as symbols
function pretty(s) {
  let out = s;
  for (let i = N - 1; i >= 0; i--) out = out.split(Kv(i)).join(`<span class="kk">K(${NAMES[i]})</span>`);
  return out.replace(/~/g, '¬').replace(/<=>/g, '⇔').replace(/&/g, '∧').replace(/\|/g, '∨');
}
function renderKB() {
  const kb = document.getElementById('kb'); if (!kb) return; kb.replaceChildren();
  const h = document.createElement('h4');
  h.textContent = t('The statements as logic (a claim holds iff its speaker is a knight)',
    'Le affermazioni in logica (un’affermazione vale sse chi la dice è un cavaliere)');
  kb.appendChild(h);
  stmts.forEach((x, i) => {
    const d = document.createElement('div'); d.className = 'formula'; d.dataset.i = i;
    d.innerHTML = `<span class="kk">K(${NAMES[i]})</span> ⇔ ${pretty(x.cstr)}`;
    kb.appendChild(d);
  });
}
function animateKB() {
  clearAnim();
  const kb = document.getElementById('kb'); if (!kb) return;
  const fs = [...kb.querySelectorAll('.formula')];
  fs.forEach(e => e.classList.remove('on'));
  if (reduced()) { fs.forEach(e => e.classList.add('on')); return; }
  fs.forEach((e, i) => anim.push(setTimeout(() => e.classList.add('on'), 500 * i + 200)));
}

// a puzzle whose statements admit exactly one consistent assignment
function genPuzzle() {
  N = LEVELS[$('level').value].n;
  for (let tries = 0; tries < 400; tries++) {
    const st = [...Array(N).keys()].map(s => makeStatement(s, N));
    // valid assignment a: for every i, a[i] equals the truth of i's statement
    let models = 0, last = null;
    for (let m = 0; m < (1 << N); m++) {
      const a = [...Array(N).keys()].map(i => !!((m >> i) & 1));
      if (st.every((x, i) => a[i] === x.cfn(a))) { models++; last = a; }
    }
    if (models === 1) { stmts = st; sol = last; guess = Array(N).fill(null); solved = false; return; }
  }
  // fallback: a classic two-islander puzzle
  N = 2;
  stmts = [
    { cstr: '~Kb', cfn: a => !a[1], en: 'Bruno is a knave', it: 'Bruno è un furfante', s: 0, j: 1 },
    { cstr: '~(Kb <=> Ka)', cfn: a => a[1] !== a[0], en: 'Ada and I are of different types', it: 'io e Ada siamo di tipo diverso', s: 1, j: 0 },
  ];
  sol = [false, true]; guess = [null, null]; solved = false;
}

const KB = () => stmts.map(x => '(' + Kv(x.s) + ' <=> ' + x.cstr + ')').join(' & ');
const sat = s => dpllSatisfiable(s) !== false;

function solve() {
  const model = dpllSatisfiable(KB());
  sol = [...Array(N).keys()].map(i => !!model[Kv(i)]);
  solved = true;
  render();
  animateKB();
}

// ------------------------------------------------------------------ figures
function figure(kind) {
  const col = kind === 'knight' ? 'var(--gold)' : kind === 'knave' ? 'var(--accent)' : 'var(--ink-soft)';
  const badge = kind === 'knight'
    ? '<path d="M44 58 h16 v7 q0 9 -8 13 q-8 -4 -8 -13 z" fill="var(--gold)" stroke="var(--ground)" stroke-width="1.5"/><path d="M52 62 v10 M48 66 h8" stroke="var(--ground)" stroke-width="1.6"/>'
    : kind === 'knave'
      ? '<path d="M44 60 h16 v5 q-8 7 -16 0 z" fill="var(--accent)"/><circle cx="49" cy="63" r="1.4" fill="var(--ground)"/><circle cx="55" cy="63" r="1.4" fill="var(--ground)"/>'
      : '<circle cx="52" cy="66" r="11" fill="none" stroke="var(--ink-soft)" stroke-width="2"/><text x="52" y="71" text-anchor="middle" font-family="Spectral,serif" font-size="15" fill="var(--ink-soft)">?</text>';
  return '<svg viewBox="0 0 70 90" aria-hidden="true">'
    + '<path d="M18 86 Q18 52 35 50 Q52 52 52 86 Z" fill="' + col + '" opacity="0.85"/>'
    + '<circle cx="35" cy="24" r="14" fill="' + col + '"/>'
    + '<circle cx="30" cy="22" r="2.2" fill="var(--ground)"/><circle cx="40" cy="22" r="2.2" fill="var(--ground)"/>'
    + '<path d="M29 30 Q35 34 41 30" fill="none" stroke="var(--ground)" stroke-width="2" stroke-linecap="round"/>'
    + badge + '</svg>';
}

const typeWord = k => k
  ? '<span class="knightword">' + t('knight', 'cavaliere') + '</span>'
  : '<span class="knaveword">' + t('knave', 'furfante') + '</span>';

function render() {
  clearAnim();
  renderKB();
  const f = $('folk'); f.replaceChildren();
  stmts.forEach((x, i) => {
    const p = document.createElement('div');
    const g = guess[i];
    const correct = solved && g !== null && g === sol[i];
    p.className = 'person' + (solved ? ' revealed' : '') + (solved && g !== null ? (correct ? ' right' : ' wrong') : '');
    const kind = solved ? (sol[i] ? 'knight' : 'knave') : 'unknown';
    p.innerHTML =
      '<div class="flip">'
      + '<div class="side front">' + figure('unknown') + '<div class="nm">' + NAMES[i] + '</div>'
      + '<div class="say">' + t(x.en, x.it) + '</div>'
      + '<div class="guess"><button type="button" data-k="1">' + t('knight', 'cavaliere') + '</button><button type="button" data-k="0">' + t('knave', 'furfante') + '</button></div></div>'
      + '<div class="side back">' + figure(kind) + '<div class="nm">' + NAMES[i] + '</div>'
      + '<div class="verdict">' + (solved ? typeWord(sol[i]) + (g === null ? '' : ' — ' + (correct ? t('you were right', 'giusto') : t('you missed', 'sbagliato'))) : '') + '</div></div>'
      + '</div>';
    if (!solved) p.querySelectorAll('.guess button').forEach(b => {
      const bk = b.dataset.k === '1';
      if (g !== null && bk === g) b.classList.add('on');
      b.onclick = () => { guess[i] = bk; render(); };
    });
    f.appendChild(p);
  });
  const pr = $('proof');
  if (solved) {
    pr.hidden = false; pr.replaceChildren();
    stmts.forEach((x, i) => {
      const li = document.createElement('li');
      const claimTrue = sol[i];                 // a knight's claim is true, a knave's is false
      const tgt = x.j !== undefined ? sol[x.j] : null;
      let why = '';
      if (x.cstr === Kv(x.j)) why = t(`so ${NAMES[x.j]} is a ` , `quindi ${NAMES[x.j]} è un `) + ' ' + typeWord(tgt);
      else if (x.cstr === '~' + Kv(x.j)) why = t(`so ${NAMES[x.j]} is a `, `quindi ${NAMES[x.j]} è un `) + ' ' + typeWord(tgt);
      li.innerHTML = '<b>' + NAMES[i] + '</b> ' + t('is a', 'è un') + ' ' + typeWord(sol[i]) + ': '
        + t(sol[i] ? 'a knight tells the truth, and the claim ' : 'a knave lies, and the claim ',
            sol[i] ? 'un cavaliere dice il vero, e l’affermazione ' : 'un furfante mente, e l’affermazione ')
        + '“' + t(x.en, x.it) + '” ' + t(claimTrue ? 'is true' : 'is false', claimTrue ? 'è vera' : 'è falsa') + (why ? ' ' + why : '') + '.';
      pr.appendChild(li);
    });
    const all = guess.every((g, i) => g === sol[i]);
    $('event').textContent = guess.some(g => g === null)
      ? t('Solved. The only consistent world is shown; flip reveals each type.', 'Risolto. L’unico mondo coerente è mostrato; il ribaltamento svela ogni tipo.')
      : all ? t('Solved, and you had them all right.', 'Risolto, e li avevi indovinati tutti.')
            : t('Solved. Compare with your guesses above.', 'Risolto. Confronta con le tue ipotesi sopra.');
  } else {
    pr.hidden = true;
    $('event').textContent = t('Each claim is true exactly when its speaker is a knight. Guess, then solve.',
      'Ogni affermazione è vera esattamente quando chi la dice è un cavaliere. Indovina, poi risolvi.');
  }
  $('info').textContent = t('A knight always tells the truth; a knave always lies. One assignment fits every claim.',
    'Un cavaliere dice sempre il vero; un furfante mente sempre. Una sola assegnazione soddisfa ogni affermazione.');
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$('proof')]).catch(() => {});
}

function newPuzzle() { genPuzzle(); render(); }
function words() {
  document.title = t('Knights and knaves', 'Cavalieri e furfanti');
  for (const o of $('level').options) o.textContent = t(LEVELS[o.value].en, LEVELS[o.value].it);
  $('newp').textContent = t('New puzzle', 'Nuovo enigma');
  $('solve').textContent = t('Solve', 'Risolvi');
}

for (const k in LEVELS) $('level').append(new Option(LEVELS[k].en, k));
words();
onLang(() => { words(); render(); });
$('level').onchange = newPuzzle;
$('newp').onclick = newPuzzle;
$('solve').onclick = solve;

genPuzzle();
render();
