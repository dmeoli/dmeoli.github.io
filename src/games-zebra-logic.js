// The Zebra puzzle (Lewis Carroll's riddle) solved as LOGIC, not as a CSP: the
// clues are read as implications and the grid is narrowed by pure deduction.
// Two kinds of step are shown. Unit propagation over the clues is forward
// chaining: each clue rules houses in or out until a value has one house left.
// When propagation stalls, a singleton-consistency probe does a small
// refutation: assume a value sits in a house, propagate, and if that reaches a
// contradiction the value is removed from that house (a resolution to the empty
// set of possibilities). The two together solve the riddle with no guessing.
// The companion scene games-zebra.html solves the same puzzle as a CSP/SAT with
// real solver traces; this one is the human, logical lane.

import { t, onLang } from './i18n.js';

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
// the book-keeping that each house holds one value per category and each value one house
function structural(p) {
  let ch = false;
  for (const c in CATS) {
    for (const v of CATS[c]) if (p[c][v].size === 1) { const h = [...p[c][v]][0]; for (const w of CATS[c]) if (w !== v && p[c][w].has(h)) { p[c][w].delete(h); ch = true; } }
    for (let h = 0; h < 5; h++) { const vs = CATS[c].filter(v => p[c][v].has(h)); if (vs.length === 1 && p[c][vs[0]].size > 1) { p[c][vs[0]] = new Set([h]); ch = true; } }
  }
  return ch;
}
function propagate(p) { let go = true; while (go) { go = false; for (const cl of CLUES) if (applyOne(p, cl)) go = true; if (structural(p)) go = true; if (contradiction(p)) return false; } return true; }

// build the recorded deduction: steps = { kind, clue, en, it, s(napshot) }
let STEPS = [];
function record(p, kind, clue, en, it) { STEPS.push({ kind, clue, en, it, s: snap(p) }); }
function build() {
  STEPS = [];
  const p = mk();
  record(p, 'start', null, 'Every value may sit in any house; the clues will narrow it down.', 'Ogni valore può stare in qualunque casa; gli indizi la restringeranno.');
  let go = true, guard = 0;
  while (go && guard++ < 200) {
    go = false;
    for (let i = 0; i < CLUES.length; i++) {
      const cl = CLUES[i];
      if (applyOne(p, cl)) { structural(p); record(p, 'clue', i + 1, `Clue ${i + 1}: ${cl.en}`, `Indizio ${i + 1}: ${cl.it}`); go = true; }
      if (contradiction(p)) return;
    }
    if (solved(p)) break;
    if (!go) {
      // propagation stalled: a singleton-consistency probe (a small refutation)
      let done = false;
      for (const c of ORDER) { for (const v of CATS[c]) { if (p[c][v].size <= 1) continue; for (const h of [...p[c][v]]) {
        const q = clone(p); q[c][v] = new Set([h]); if (!propagate(q)) {
          p[c][v].delete(h); structural(p); propagate(p);
          record(p, 'probe', null,
            `Suppose the ${nmEn(v)} were in house ${h + 1}: the clues then clash, so it is ruled out.`,
            `Supponiamo ${nmIt(v)} nella casa ${h + 1}: gli indizi si contraddicono, quindi si esclude.`);
          done = true; go = true; break;
        }
      } if (done) break; } if (done) break; }
    }
  }
  if (solved(p)) record(p, 'done', null, 'Solved by logic alone.', 'Risolto per sola logica.');
}
const nmEn = v => NAME[v][0], nmIt = v => NAME[v][1];

// ------------------------------------------------------------------ view
const $ = id => document.getElementById(id);
let pos = 0;

function cellCands(s, c, h) { return CATS[c].filter(v => s[c][v].includes(h)); }
function render() {
  const st = STEPS[pos], s = st.s, prev = pos > 0 ? STEPS[pos - 1].s : null;
  // grid
  const g = $('grid'); g.replaceChildren();
  const corner = document.createElement('div'); corner.className = 'zh corner'; g.appendChild(corner);
  for (let h = 0; h < 5; h++) { const d = document.createElement('div'); d.className = 'zh'; d.textContent = t(`House ${h + 1}`, `Casa ${h + 1}`); g.appendChild(d); }
  for (const c of ORDER) {
    const lab = document.createElement('div'); lab.className = 'zl'; lab.textContent = t(CATL[c][0], CATL[c][1]); g.appendChild(lab);
    for (let h = 0; h < 5; h++) {
      const cell = document.createElement('div'); cell.className = 'zc';
      const cands = cellCands(s, c, h);
      const changed = prev && cellCands(prev, c, h).length !== cands.length;
      if (changed) cell.classList.add('chg');
      if (cands.length === 1) {
        cell.classList.add('set', 'cat-' + c);
        const v = cands[0];
        cell.innerHTML = `<span class="ic">${ICON[c][v]}</span><span class="nm">${nm(v)}</span>`;
      } else {
        for (const v of cands) { const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = ICON[c][v]; chip.title = nm(v); cell.appendChild(chip); }
      }
      g.appendChild(cell);
    }
  }
  // clues
  $('clues').querySelectorAll('.clue').forEach((el, i) => el.classList.toggle('on', st.kind === 'clue' && st.clue === i + 1));
  // text
  $('event').textContent = t(st.en, st.it);
  $('event').className = 'event' + (st.kind === 'probe' ? ' probe' : st.kind === 'done' ? ' done' : '');
  $('count').textContent = t(`step ${pos} of ${STEPS.length - 1}`, `passo ${pos} di ${STEPS.length - 1}`);
  // answer banner
  const last = STEPS[STEPS.length - 1].s;
  const show = st.kind === 'done';
  $('answer').style.display = show ? '' : 'none';
  if (show) {
    const who = cat => { for (const v of CATS[cat]) if (last[cat][v].length === 1) { } return null; };
    const natAt = h => CATS.nat.find(v => last.nat[v][0] === h);
    const waterH = last.drink.Water[0], zebraH = last.pet.Zebra[0];
    $('answer').innerHTML = t(
      `💧 The <b>${NAME[natAt(waterH)][0]}</b> drinks water &nbsp;·&nbsp; 🦓 The <b>${NAME[natAt(zebraH)][0]}</b> owns the zebra`,
      `💧 Il <b>${NAME[natAt(waterH)][1]}</b> beve acqua &nbsp;·&nbsp; 🦓 Il <b>${NAME[natAt(zebraH)][1]}</b> ha la zebra`);
  }
}
function go(d) { pos = Math.max(0, Math.min(STEPS.length - 1, pos + d)); render(); }
let timer = null;
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); if (pos >= STEPS.length - 1) { pos = 0; render(); } $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { if (pos >= STEPS.length - 1) stop(); else go(1); }, 650); }
function reset() { stop(); pos = 0; render(); }

function renderClues() {
  const box = $('clues'); box.replaceChildren();
  CLUES.forEach((cl, i) => { const d = document.createElement('div'); d.className = 'clue'; d.innerHTML = `<span class="n">${i + 1}</span><span class="tx">${t(cl.en, cl.it)}</span>`; box.appendChild(d); });
}
function words() {
  document.title = t('Zebra by logic', 'Zebra per logica');
  $('step').textContent = t('Step', 'Passo'); $('back').textContent = t('Back', 'Indietro'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
  renderClues(); render();
}

build();
$('step').onclick = () => { stop(); go(1); };
$('back').onclick = () => { stop(); go(-1); };
$('play').onclick = play;
$('reset').onclick = reset;
onLang(words);
words();
