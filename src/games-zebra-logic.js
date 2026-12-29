// The Zebra puzzle (Lewis Carroll's riddle) solved as LOGIC, not as a CSP. Two
// modes share one engine. WATCH replays the deduction: each clue, read as a
// position constraint on the five houses, is shown as a formula and lights up
// when it fires, the cells it changes flash, and when unit propagation stalls a
// singleton-consistency probe does a small refutation, drawn as a decision tree
// (assume a value sits in a house, propagate, reach a contradiction, drop it).
// PLAY lets you solve it yourself: click a candidate to rule it out, ask for a
// hint (the next deduction the solver would make) or check your grid against the
// solution. The sister scene games-zebra.html solves the same puzzle as a
// CSP/SAT with real solver traces; this is the human, logical lane.

import { t, onLang } from './i18n.js?v=cde06e9';

const CATS = {
  nat: ['English', 'Spanish', 'Ukrainian', 'Norwegian', 'Japanese'],
  col: ['Red', 'Green', 'Ivory', 'Yellow', 'Blue'],
  pet: ['Dog', 'Snails', 'Fox', 'Horse', 'Zebra'],
  drink: ['Coffee', 'Tea', 'Milk', 'OJ', 'Water'],
  smoke: ['OldGold', 'Kools', 'Chesterfield', 'LuckyStrike', 'Parliament'],
};
const CATL = { nat: ['Nationality', 'Nazionalità'], col: ['House color', 'Colore'], pet: ['Pet', 'Animale'], drink: ['Drink', 'Bevanda'], smoke: ['Cigarette', 'Sigaretta'] };
const ORDER = ['nat', 'col', 'pet', 'drink', 'smoke'];
const ICON = {
  nat: { English: '🇬🇧', Spanish: '🇪🇸', Ukrainian: '🇺🇦', Norwegian: '🇳🇴', Japanese: '🇯🇵' },
  col: { Red: '🟥', Green: '🟩', Ivory: '⬜', Yellow: '🟨', Blue: '🟦' },
  pet: { Dog: '🐕', Snails: '🐌', Fox: '🦊', Horse: '🐎', Zebra: '🦓' },
  drink: { Coffee: '☕', Tea: '🍵', Milk: '🥛', OJ: '🧃', Water: '💧' },
  smoke: { OldGold: 'OG', Kools: 'Ko', Chesterfield: 'Ch', LuckyStrike: 'LS', Parliament: 'Pa' },
};
const NAME = {
  English: ['Englishman', 'inglese'], Spanish: ['Spaniard', 'spagnolo'], Ukrainian: ['Ukrainian', 'ucraino'], Norwegian: ['Norwegian', 'norvegese'], Japanese: ['Japanese', 'giapponese'],
  Red: ['red', 'rossa'], Green: ['green', 'verde'], Ivory: ['ivory', 'avorio'], Yellow: ['yellow', 'gialla'], Blue: ['blue', 'blu'],
  Dog: ['dog', 'cane'], Snails: ['snails', 'lumache'], Fox: ['fox', 'volpe'], Horse: ['horse', 'cavallo'], Zebra: ['zebra', 'zebra'],
  Coffee: ['coffee', 'caffè'], Tea: ['tea', 'tè'], Milk: ['milk', 'latte'], OJ: ['orange juice', 'succo d’arancia'], Water: ['water', 'acqua'],
  OldGold: ['Old Gold', 'Old Gold'], Kools: ['Kools', 'Kools'], Chesterfield: ['Chesterfield', 'Chesterfield'], LuckyStrike: ['Lucky Strike', 'Lucky Strike'], Parliament: ['Parliament', 'Parliament'],
};
const nm = v => t(NAME[v][0], NAME[v][1]);
const nmEn = v => NAME[v][0], nmIt = v => NAME[v][1];

// the fourteen clues, as relations the engine propagates, each with its text
const CLUES = [
  { type: 'same', a: ['nat', 'English'], b: ['col', 'Red'], en: 'The Englishman lives in the red house.', it: 'L’inglese vive nella casa rossa.' },
  { type: 'same', a: ['nat', 'Spanish'], b: ['pet', 'Dog'], en: 'The Spaniard owns the dog.', it: 'Lo spagnolo ha il cane.' },
  { type: 'same', a: ['drink', 'Coffee'], b: ['col', 'Green'], en: 'Coffee is drunk in the green house.', it: 'Nella casa verde si beve caffè.' },
  { type: 'same', a: ['nat', 'Ukrainian'], b: ['drink', 'Tea'], en: 'The Ukrainian drinks tea.', it: 'L’ucraino beve tè.' },
  { type: 'right', g: ['col', 'Green'], i: ['col', 'Ivory'], en: 'The green house is immediately right of the ivory house.', it: 'La casa verde è subito a destra di quella avorio.' },
  { type: 'same', a: ['smoke', 'OldGold'], b: ['pet', 'Snails'], en: 'The Old Gold smoker owns snails.', it: 'Chi fuma Old Gold ha le lumache.' },
  { type: 'same', a: ['smoke', 'Kools'], b: ['col', 'Yellow'], en: 'Kools are smoked in the yellow house.', it: 'Nella casa gialla si fumano Kools.' },
  { type: 'fixed', v: ['drink', 'Milk'], house: 2, en: 'Milk is drunk in the middle house.', it: 'Nella casa centrale si beve latte.' },
  { type: 'fixed', v: ['nat', 'Norwegian'], house: 0, en: 'The Norwegian lives in the first house.', it: 'Il norvegese vive nella prima casa.' },
  { type: 'next', a: ['smoke', 'Chesterfield'], b: ['pet', 'Fox'], en: 'Chesterfields are smoked next to the house with the fox.', it: 'I Chesterfield si fumano accanto alla casa con la volpe.' },
  { type: 'next', a: ['smoke', 'Kools'], b: ['pet', 'Horse'], en: 'Kools are smoked next to the house with the horse.', it: 'I Kools si fumano accanto alla casa con il cavallo.' },
  { type: 'same', a: ['smoke', 'LuckyStrike'], b: ['drink', 'OJ'], en: 'The Lucky Strike smoker drinks orange juice.', it: 'Chi fuma Lucky Strike beve succo d’arancia.' },
  { type: 'same', a: ['nat', 'Japanese'], b: ['smoke', 'Parliament'], en: 'The Japanese smokes Parliaments.', it: 'Il giapponese fuma Parliament.' },
  { type: 'next', a: ['nat', 'Norwegian'], b: ['col', 'Blue'], en: 'The Norwegian lives next to the blue house.', it: 'Il norvegese vive accanto alla casa blu.' },
];
// each clue as a position constraint, h(x) the house (1..5) of value x
function clause(cl) {
  const H = ref => `h(${nm(ref[1])})`;
  if (cl.type === 'fixed') return `h(${nm(cl.v[1])}) = ${cl.house + 1}`;
  if (cl.type === 'same') return `${H(cl.a)} = ${H(cl.b)}`;
  if (cl.type === 'right') return `${H(cl.g)} = ${H(cl.i)} + 1`;
  return `|${H(cl.a)} − ${H(cl.b)}| = 1`;   // next
}

// ------------------------------------------------------------------ the engine
const mk = () => { const p = {}; for (const c in CATS) { p[c] = {}; for (const v of CATS[c]) p[c][v] = new Set([0, 1, 2, 3, 4]); } return p; };
const clone = p => { const q = {}; for (const c in p) { q[c] = {}; for (const v in p[c]) q[c][v] = new Set(p[c][v]); } return q; };
const snap = p => { const q = {}; for (const c in CATS) { q[c] = {}; for (const v of CATS[c]) q[c][v] = [...p[c][v]]; } return q; };
const restrict = (s, al) => { let ch = false; for (const h of [...s]) if (!al.has(h)) { s.delete(h); ch = true; } return ch; };
const inter = (a, b) => new Set([...a].filter(h => b.has(h)));
const neigh = s => { const r = new Set(); for (const h of s) { if (h > 0) r.add(h - 1); if (h < 4) r.add(h + 1); } return r; };
const contradiction = p => { for (const c in CATS) for (const v of CATS[c]) if (p[c][v].size === 0) return true; return false; };
const solved = p => { for (const c in CATS) for (const v of CATS[c]) if (p[c][v].size !== 1) return false; return true; };

function applyOne(p, cl) {
  let ch = false;
  if (cl.type === 'fixed') { const [c, v] = cl.v; if (restrict(p[c][v], new Set([cl.house]))) ch = true; }
  else if (cl.type === 'same') { const [ca, va] = cl.a, [cb, vb] = cl.b; const it = inter(p[ca][va], p[cb][vb]); if (restrict(p[ca][va], it)) ch = true; if (restrict(p[cb][vb], it)) ch = true; }
  else if (cl.type === 'right') { const [cg, vg] = cl.g, [ci, vi] = cl.i; const ga = new Set([...p[ci][vi]].map(h => h + 1).filter(h => h <= 4)); const ia = new Set([...p[cg][vg]].map(h => h - 1).filter(h => h >= 0)); if (restrict(p[cg][vg], ga)) ch = true; if (restrict(p[ci][vi], ia)) ch = true; }
  else if (cl.type === 'next') { const [ca, va] = cl.a, [cb, vb] = cl.b; if (restrict(p[ca][va], neigh(p[cb][vb]))) ch = true; if (restrict(p[cb][vb], neigh(p[ca][va]))) ch = true; }
  return ch;
}
// each house holds one value per category and each value one house
function structural(p) {
  let ch = false;
  for (const c in CATS) {
    for (const v of CATS[c]) if (p[c][v].size === 1) { const h = [...p[c][v]][0]; for (const w of CATS[c]) if (w !== v && p[c][w].has(h)) { p[c][w].delete(h); ch = true; } }
    for (let h = 0; h < 5; h++) { const vs = CATS[c].filter(v => p[c][v].has(h)); if (vs.length === 1 && p[c][vs[0]].size > 1) { p[c][vs[0]] = new Set([h]); ch = true; } }
  }
  return ch;
}
function propagate(p) { let go = true; while (go) { go = false; for (const cl of CLUES) if (applyOne(p, cl)) go = true; if (structural(p)) go = true; if (contradiction(p)) return false; } return true; }

// build the recorded deduction: each step keeps a snapshot, the clue or probe
// that produced it, and the text
let STEPS = [], SOLUTION = null;
function record(st) { STEPS.push(st); }
function build() {
  STEPS = [];
  const p = mk();
  record({ kind: 'start', s: snap(p), en: 'Every value may sit in any house; the clues will narrow it down.', it: 'Ogni valore può stare in qualunque casa; gli indizi restringeranno le possibilità.' });
  let go = true, guard = 0;
  while (go && guard++ < 200) {
    go = false;
    for (let i = 0; i < CLUES.length; i++) {
      const cl = CLUES[i];
      if (applyOne(p, cl)) { structural(p); record({ kind: 'clue', clue: i + 1, s: snap(p), en: `Clue ${i + 1}: ${cl.en}`, it: `Indizio ${i + 1}: ${cl.it}` }); go = true; }
      if (contradiction(p)) return;
    }
    if (solved(p)) break;
    if (!go) {
      let done = false;
      for (const c of ORDER) { for (const v of CATS[c]) { if (p[c][v].size <= 1) continue; for (const h of [...p[c][v]]) {
        const q = clone(p); q[c][v] = new Set([h]); if (!propagate(q)) {
          p[c][v].delete(h); structural(p); propagate(p);
          record({ kind: 'probe', probe: { v, h }, s: snap(p),
            en: `Suppose the ${nmEn(v)} were in house ${h + 1}: the clues then clash, so it is ruled out.`,
            it: `Supponiamo ${nmIt(v)} nella casa ${h + 1}: gli indizi si contraddicono, quindi si esclude.` });
          done = true; go = true; break;
        }
      } if (done) break; } if (done) break; }
    }
  }
  if (solved(p)) { SOLUTION = snap(p); record({ kind: 'done', s: snap(p), en: 'Solved by logic alone.', it: 'Risolto con la sola logica.' }); }
}

// ------------------------------------------------------------------ view
const $ = id => document.getElementById('zl-' + id);
const cellCands = (s, c, h) => CATS[c].filter(v => s[c][v].includes(h));
let mode = 'watch', pos = 0, timer = null;

// the deduction grid. onChip, when given, makes the candidate chips clickable
function drawGrid(s, prev, onChip, wrong) {
  const g = $('grid'); g.replaceChildren();
  const corner = document.createElement('div'); corner.className = 'zh corner'; g.appendChild(corner);
  for (let h = 0; h < 5; h++) { const d = document.createElement('div'); d.className = 'zh'; d.textContent = t(`House ${h + 1}`, `Casa ${h + 1}`); g.appendChild(d); }
  for (const c of ORDER) {
    const lab = document.createElement('div'); lab.className = 'zl'; lab.textContent = t(CATL[c][0], CATL[c][1]); g.appendChild(lab);
    for (let h = 0; h < 5; h++) {
      const cell = document.createElement('div'); cell.className = 'zc';
      const cands = cellCands(s, c, h);
      if (prev && cellCands(prev, c, h).length !== cands.length) cell.classList.add('chg');
      if (wrong && wrong.has(c + h)) cell.classList.add('wrong');
      if (cands.length === 1) {
        cell.classList.add('set', 'cat-' + c);
        const v = cands[0];
        cell.innerHTML = `<span class="ic">${ICON[c][v]}</span><span class="nm">${nm(v)}</span>`;
      } else if (cands.length === 0) {
        cell.classList.add('empty'); cell.textContent = '∅';
      } else {
        for (const v of cands) {
          const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = ICON[c][v]; chip.title = nm(v);
          if (onChip) { chip.classList.add('live'); chip.onclick = () => onChip(c, v, h); }
          cell.appendChild(chip);
        }
      }
      g.appendChild(cell);
    }
  }
}

function drawClues(activeClue) {
  $('clues').querySelectorAll('.clue').forEach((el, i) => el.classList.toggle('on', activeClue === i + 1));
}

// the refutation drawn as a small decision tree, shown on a probe step
function drawTree(pr) {
  const box = $('tree');
  if (!pr) { box.style.display = 'none'; box.replaceChildren(); return; }
  box.style.display = '';
  const node = (cls, html) => `<span class="tn ${cls}">${html}</span>`;
  const arrow = lab => `<span class="ta">${lab ? `<span class="tl">${lab}</span>` : ''}→</span>`;
  box.innerHTML =
    node('assume', t(`assume h(${nmEn(pr.v)}) = ${pr.h + 1}`, `ipotesi h(${nmIt(pr.v)}) = ${pr.h + 1}`)) +
    arrow(t('propagate', 'propagazione')) +
    node('clash', t('⊥ clash', '⊥ assurdo')) +
    arrow('') +
    node('concl', t(`so h(${nmEn(pr.v)}) ≠ ${pr.h + 1}`, `quindi h(${nmIt(pr.v)}) ≠ ${pr.h + 1}`));
}

// ---- WATCH ----
function renderWatch() {
  const st = STEPS[pos], prev = pos > 0 ? STEPS[pos - 1].s : null;
  drawGrid(st.s, prev, null, null);
  drawClues(st.kind === 'clue' ? st.clue : null);
  drawTree(st.kind === 'probe' ? st.probe : null);
  $('event').textContent = t(st.en, st.it);
  $('event').className = 'event' + (st.kind === 'probe' ? ' probe' : st.kind === 'done' ? ' done' : '');
  $('count').textContent = t(`step ${pos} of ${STEPS.length - 1}`, `passo ${pos} di ${STEPS.length - 1}`);
  banner(st.kind === 'done' ? 'answer' : null, st.kind === 'done' ? answerHTML() : '');
}
function answerHTML() {
  const last = SOLUTION; const natAt = h => CATS.nat.find(v => last.nat[v][0] === h);
  const waterH = last.drink.Water[0], zebraH = last.pet.Zebra[0];
  return t(`💧 The <b>${NAME[natAt(waterH)][0]}</b> drinks water &nbsp;·&nbsp; 🦓 The <b>${NAME[natAt(zebraH)][0]}</b> owns the zebra`,
           `💧 Il <b>${NAME[natAt(waterH)][1]}</b> beve acqua &nbsp;·&nbsp; 🦓 Il <b>${NAME[natAt(zebraH)][1]}</b> ha la zebra`);
}
function go(d) { pos = Math.max(0, Math.min(STEPS.length - 1, pos + d)); renderWatch(); }
function stopPlay() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function autoplay() { if (timer) return stopPlay(); if (pos >= STEPS.length - 1) { pos = 0; renderWatch(); } $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { if (pos >= STEPS.length - 1) stopPlay(); else go(1); }, 650); }

// ---- PLAY ----
let U = null;
function playStart() { stopPlay(); U = snap(mk()); for (const c in U) for (const v in U[c]) U[c][v] = new Set(U[c][v]); banner(null); renderPlay(); }
function eliminate(c, v, h) {
  if (!U[c][v].has(h)) return;
  U[c][v].delete(h);
  structural(U);                 // the obvious bookkeeping is done for you
  renderPlay();
  if (checkSolved()) banner('answer', t('Solved: you did it by logic.', 'Risolto: ce l’hai fatta con la sola logica.'));
}
const uSolved = () => { for (const c in CATS) for (const v of CATS[c]) if (U[c][v].size !== 1) return false; return true; };
function checkSolved() { if (!uSolved()) return false; for (const c in CATS) for (const v of CATS[c]) if (U[c][v][Symbol.iterator] && [...U[c][v]][0] !== SOLUTION[c][v][0]) return false; return true; }
function renderPlay(wrong) {
  drawGrid(snap(U), null, eliminate, wrong);
  drawClues(null); drawTree(null);
  $('event').textContent = t('Click a candidate to rule it out. Clues are formulas below; ask for a hint or check your grid.',
    'Clicca un candidato per escluderlo. Gli indizi sono le formule sotto; chiedi un suggerimento o verifica la griglia.');
  $('event').className = 'event';
  $('count').textContent = '';
}
function hint() {                // apply the next deduction the solver would make to U
  for (let i = 0; i < CLUES.length; i++) { const before = snap(U); if (applyOne(U, CLUES[i])) { structural(U); drawClues(i + 1); renderPlayKeepClue(i + 1); return; } }
  // propagation stalled: find a refuting probe
  for (const c of ORDER) for (const v of CATS[c]) { if (U[c][v].size <= 1) continue; for (const h of [...U[c][v]]) { const q = clone(U); q[c][v] = new Set([h]); if (!propagate(q)) { U[c][v].delete(h); structural(U); renderPlay(); drawTree({ v, h }); return; } } }
  renderPlay();
}
function renderPlayKeepClue(i) { drawGrid(snap(U), null, eliminate, null); drawClues(i); drawTree(null); if (checkSolved()) banner('answer', t('Solved: you did it by logic.', 'Risolto: ce l’hai fatta con la sola logica.')); }
function check() {               // flag the cells where a solution value was ruled out
  const wrong = new Set();
  for (const c in CATS) for (let h = 0; h < 5; h++) {
    const want = CATS[c].find(v => SOLUTION[c][v][0] === h);
    if (!U[c][want].has(h)) wrong.add(c + h);
  }
  renderPlay(wrong);
  banner(wrong.size ? 'wrong' : 'ok',
    wrong.size ? t(`${wrong.size} cell(s) rule out a value that belongs there (in red).`, `${wrong.size} cella/e escludono un valore che invece ci sta (in rosso).`)
               : t('No mistake so far: every move is sound.', 'Nessun errore finora: ogni mossa è corretta.'));
}

function banner(kind, html) {
  const b = $('banner');
  if (!kind) { b.style.display = 'none'; b.replaceChildren(); return; }
  b.style.display = ''; b.className = 'answer ' + kind; b.innerHTML = html;
}

function setMode(m) {
  mode = m; stopPlay();
  $('mwatch').classList.toggle('on', m === 'watch'); $('mplay').classList.toggle('on', m === 'play');
  $('mwatch').setAttribute('aria-pressed', String(m === 'watch')); $('mplay').setAttribute('aria-pressed', String(m === 'play'));
  $('watchctl').style.display = m === 'watch' ? '' : 'none';
  $('playctl').style.display = m === 'play' ? '' : 'none';
  if (m === 'watch') { pos = 0; renderWatch(); } else playStart();
}

function renderClues() {
  const box = $('clues'); box.replaceChildren();
  CLUES.forEach((cl, i) => {
    const d = document.createElement('div'); d.className = 'clue';
    d.innerHTML = `<span class="n">${i + 1}</span><span class="cl">${clause(cl)}</span><span class="tx">${t(cl.en, cl.it)}</span>`;
    box.appendChild(d);
  });
}
function words() {
  $('mwatch').textContent = t('Watch', 'Guarda'); $('mplay').textContent = t('Play', 'Gioca');
  $('step').textContent = t('Step', 'Passo'); $('back').textContent = t('Back', 'Indietro'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
  $('restart').textContent = t('Restart', 'Ricomincia'); $('hint').textContent = t('Hint', 'Suggerimento'); $('check').textContent = t('Check', 'Verifica');
  renderClues();
  if (mode === 'watch') renderWatch(); else renderPlay();
}

build();
$('mwatch').onclick = () => setMode('watch');
$('mplay').onclick = () => setMode('play');
$('step').onclick = () => { stopPlay(); go(1); };
$('back').onclick = () => { stopPlay(); go(-1); };
$('play').onclick = autoplay;
$('reset').onclick = () => { stopPlay(); pos = 0; renderWatch(); };
$('restart').onclick = playStart;
$('hint').onclick = hint;
$('check').onclick = check;
onLang(words);
words();
