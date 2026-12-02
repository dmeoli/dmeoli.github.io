// A deductive mystery played on a first-order knowledge base. A crime has one
// culprit, one room and one weapon; the clues are logical facts (Motive, InRoom,
// HadWeapon and the forensics MurderRoom, MurderWeapon), and one rule ties them:
//   (Motive(x) & InRoom(x,r) & MurderRoom(r) & HadWeapon(x,w) & MurderWeapon(w)) ==> Guilty(x)
// The player turns clues over and accuses a guest; the engine deduces the real
// culprit by forward chaining (folFcAsk of aima-javascript) and the proof tree
// is the trace it returns: the guilty guest, the facts that matched, the rule.

import { t, onLang } from './i18n.js';
import { FolKB, expr, folFcAsk } from './aima-js/logic.js';

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const SUSPECTS = [
  { id: 'Viola', en: 'Viola', it: 'Viola', color: '#7338a8' },
  { id: 'Edera', en: 'Edera', it: 'Edera', color: '#3f7d4e' },
  { id: 'Cobalto', en: 'Cobalto', it: 'Cobalto', color: '#2f5fa8' },
  { id: 'Ambra', en: 'Ambra', it: 'Ambra', color: '#b5862a' },
  { id: 'Bruno', en: 'Bruno', it: 'Bruno', color: '#8a5a3b' },
];
const ROOMS = [
  { id: 'Library', en: 'the library', it: 'la biblioteca' },
  { id: 'Kitchen', en: 'the kitchen', it: 'la cucina' },
  { id: 'Study', en: 'the study', it: 'lo studio' },
  { id: 'Conservatory', en: 'the conservatory', it: 'la serra' },
];
const WEAPONS = [
  { id: 'Dagger', en: 'the dagger', it: 'il pugnale' },
  { id: 'Candlestick', en: 'the candlestick', it: 'il candeliere' },
  { id: 'Rope', en: 'the rope', it: 'la corda' },
  { id: 'Wrench', en: 'the wrench', it: 'la chiave inglese' },
];
const byId = (arr, id) => arr.find(e => e.id === id);
const nameOf = (arr, id) => { const e = byId(arr, id); return t(e.en, e.it); };

const RULE = '(Motive(x) & InRoom(x, r) & MurderRoom(r) & HadWeapon(x, w) & MurderWeapon(w)) ==> Guilty(x)';

let C, score, flipped, accused, result, usedKeys = new Set(), anim = [];
const clearAnim = () => { anim.forEach(clearTimeout); anim = []; };
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// the rule's conjuncts: the functor, the variables it introduces, and the bilingual label
const CONJ = [
  { fn: 'Motive', vars: ['x'] },
  { fn: 'InRoom', vars: ['x', 'r'] },
  { fn: 'MurderRoom', vars: ['r'] },
  { fn: 'HadWeapon', vars: ['x', 'w'] },
  { fn: 'MurderWeapon', vars: ['w'] },
];
const functorOf = lit => (lit.match(/^([A-Za-z]+)/) || [])[1];

// a case with a unique culprit: the only guest with a motive who is in the
// murder room and holds the murder weapon
function genCase() {
  const culprit = pick(SUSPECTS).id, room = pick(ROOMS).id, weapon = pick(WEAPONS).id;
  const loc = {}, seen = {}, motive = {};
  for (const s of SUSPECTS) {
    loc[s.id] = pick(ROOMS).id;
    seen[s.id] = pick(WEAPONS).id;
    motive[s.id] = Math.random() < 0.55;
  }
  loc[culprit] = room; seen[culprit] = weapon; motive[culprit] = true;
  // break any other guest who would also match all three
  for (const s of SUSPECTS) {
    if (s.id === culprit) continue;
    if (loc[s.id] === room && seen[s.id] === weapon && motive[s.id])
      seen[s.id] = pick(WEAPONS.filter(w => w.id !== weapon)).id;
  }
  C = { culprit, room, weapon, loc, seen, motive };
  score = 0; flipped = new Set(); accused = null; result = null; usedKeys = new Set();
}

function facts() {
  const f = [`MurderRoom(${C.room})`, `MurderWeapon(${C.weapon})`];
  for (const s of SUSPECTS) {
    f.push(`InRoom(${s.id}, ${C.loc[s.id]})`, `HadWeapon(${s.id}, ${C.seen[s.id]})`);
    if (C.motive[s.id]) f.push(`Motive(${s.id})`);
  }
  return f;
}

// forward chaining with the proof trace; returns the guilty id and the matched facts
function deduce() {
  const kb = new FolKB([RULE, ...facts()]);
  const trace = [];
  let guilty = null;
  for (const _ of folFcAsk(kb, expr('Guilty(x)'), { trace })) { /* consume to fill the trace */ }
  const g = trace.find(e => String(e.fact).startsWith('Guilty('));
  if (g) {
    const sub = {};
    for (const v in (g.theta || {})) sub[v] = g.theta[v] && g.theta[v].op !== undefined ? g.theta[v].op : String(g.theta[v]);
    return { guilty: C.culprit, premises: g.premises.map(String), sub };
  }
  return { guilty: C.culprit, premises: [], sub: {} };
}

// ------------------------------------------------------------------ drawing
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };

function faceSvg(color, i) {
  const acc = [
    '<path d="M22 22 Q40 4 58 22" fill="none" stroke="' + color + '" stroke-width="5"/>',                                   // swept hair
    '<rect x="26" y="7" width="28" height="7" rx="2" fill="' + color + '"/><rect x="18" y="13" width="44" height="4" fill="' + color + '"/>', // hat
    '<g fill="none" stroke="#2e2040" stroke-width="2"><circle cx="33" cy="29" r="6"/><circle cx="47" cy="29" r="6"/><path d="M39 29h2"/></g>', // glasses
    '<path d="M28 41 Q40 48 52 41" stroke="' + color + '" stroke-width="4" fill="none" stroke-linecap="round"/>',            // mustache
    '<path d="M40 10 l7 9 h-14 z" fill="' + color + '"/>',                                                                   // tuft
  ][i % 5];
  return '<svg viewBox="0 0 80 62" aria-hidden="true"><circle cx="40" cy="33" r="19" fill="' + color + '" opacity="0.9"/>'
    + '<circle cx="33" cy="31" r="2.6" fill="#fff"/><circle cx="47" cy="31" r="2.6" fill="#fff"/>'
    + '<path d="M33 41 Q40 47 47 41" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>' + acc + '</svg>';
}

const WGLYPH = {
  Dagger: '<g fill="var(--accent)"><path d="M32 4 L37 30 L27 30 Z"/><rect x="21" y="30" width="22" height="4" rx="1"/><rect x="30" y="34" width="4" height="11"/></g>',
  Candlestick: '<g fill="var(--accent)"><rect x="30" y="12" width="4" height="18"/><rect x="23" y="30" width="18" height="4"/><path d="M26 45 h12 l-3 -11 h-6 z"/></g><path d="M32 4 q4 5 0 9 q-4 -4 0 -9" fill="var(--gold)"/>',
  Rope: '<path d="M14 26 q7 -13 14 0 q7 13 14 0" fill="none" stroke="var(--accent)" stroke-width="4"/><circle cx="48" cy="26" r="7" fill="none" stroke="var(--accent)" stroke-width="4"/>',
  Wrench: '<g fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round"><path d="M24 42 L39 27"/><path d="M39 27 a9 9 0 1 1 -2 -8 l-6 6 l5 5 z"/></g>',
};
const RGLYPH = {
  Library: '<g fill="var(--accent)"><rect x="18" y="12" width="6" height="28"/><rect x="26" y="17" width="6" height="23"/><rect x="34" y="12" width="6" height="28"/><rect x="42" y="20" width="6" height="20"/></g>',
  Kitchen: '<g fill="var(--accent)"><rect x="21" y="22" width="22" height="16" rx="3"/><rect x="16" y="26" width="6" height="3"/><rect x="42" y="26" width="6" height="3"/><rect x="28" y="15" width="8" height="4" rx="2"/></g>',
  Study: '<g fill="var(--accent)"><rect x="16" y="34" width="30" height="4"/><rect x="20" y="38" width="3" height="7"/><rect x="40" y="38" width="3" height="7"/><rect x="41" y="14" width="3" height="20"/><path d="M34 14 h16 l-4 8 h-8 z"/></g>',
  Conservatory: '<g fill="var(--accent)"><rect x="26" y="34" width="12" height="9" rx="1"/><path d="M32 34 C19 28 24 12 32 20 C40 12 45 28 32 34"/></g>',
};
const weaponGlyph = id => WGLYPH[id] || '';
const roomGlyph = id => RGLYPH[id] || '';
const motiveGlyph = has => has
  ? '<g fill="var(--gold)"><circle cx="32" cy="24" r="14" fill="none" stroke="var(--gold)" stroke-width="3"/><rect x="30" y="15" width="4" height="11" rx="1"/><circle cx="32" cy="31" r="2.4"/></g>'
  : '<g opacity="0.5"><circle cx="32" cy="24" r="14" fill="none" stroke="var(--ink-soft)" stroke-width="3"/><rect x="24" y="22" width="16" height="4" rx="2" fill="var(--ink-soft)"/></g>';

// a clue card that flips over in 3D to reveal its fact
function clueCard(key, glyph, name, reveal, forensic) {
  const up = flipped.has(key) || usedKeys.has(key);
  const d = document.createElement('div');
  d.className = 'cluecard' + (forensic ? ' forensic' : '') + (up ? '' : ' hidden') + (usedKeys.has(key) ? ' used' : '');
  d.tabIndex = 0;
  d.setAttribute('role', 'button');
  d.setAttribute('aria-label', name + ': ' + (up ? reveal : t('hidden clue', 'indizio coperto')));
  d.innerHTML = '<div class="flip">'
    + '<div class="side front"><div class="q">?</div><div class="hint">' + t('turn over', 'gira') + '</div></div>'
    + '<div class="side back"><svg viewBox="0 0 64 48" aria-hidden="true">' + glyph + '</svg><div class="name">' + name + '</div><div class="clue">' + reveal + '</div></div>'
    + '</div>';
  const flip = () => { if (!flipped.has(key) && !usedKeys.has(key)) { flipped.add(key); score++; render(); } };
  d.addEventListener('click', flip);
  d.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  return d;
}

function group(title, tag, cards) {
  const sec = document.createElement('section');
  const h = document.createElement('h3'); h.innerHTML = title + (tag ? ' <span class="tag">' + tag + '</span>' : '');
  sec.appendChild(h);
  const row = document.createElement('div'); row.className = 'cards';
  cards.forEach(c => row.appendChild(c)); sec.appendChild(row);
  return sec;
}

function board() {
  const b = $('board'); b.replaceChildren();
  const sus = SUSPECTS.map((s, i) => {
    const d = document.createElement('div');
    const guilty = result && result.guilty === s.id;
    d.className = 'suspect' + (result ? '' : ' pick') + (accused === s.id ? ' accuse' : '') + (guilty ? ' guilty' : '') + (result && !guilty ? ' cleared' : '');
    d.innerHTML = faceSvg(s.color, i) + '<div class="name">' + t(s.en, s.it) + '</div>';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'acc';
    btn.textContent = result ? (guilty ? t('guilty', 'colpevole') : t('cleared', 'scagionato')) : t('accuse', 'accusa');
    btn.disabled = !!result;
    btn.onclick = () => accuse(s.id);
    d.appendChild(btn);
    return d;
  });
  b.appendChild(group(t('The guests', 'Gli ospiti'), t('accuse one', 'accusane uno'), sus));
  b.appendChild(group(t('Forensics', 'La scientifica'), t('the scene', 'la scena'), [
    clueCard('f-room', roomGlyph(C.room), nameOf(ROOMS, C.room), t('murder room', 'stanza del delitto'), true),
    clueCard('f-weapon', weaponGlyph(C.weapon), nameOf(WEAPONS, C.weapon), t('murder weapon', 'arma del delitto'), true),
  ]));
  b.appendChild(group(t('Motives', 'Moventi'), t('who had a reason', 'chi aveva una ragione'),
    SUSPECTS.map(s => clueCard('m-' + s.id, motiveGlyph(C.motive[s.id]), t(s.en, s.it),
      C.motive[s.id] ? t('had a motive', 'aveva un movente') : t('no motive', 'nessun movente')))));
  b.appendChild(group(t('Who was where', 'Chi era dove'), t('the rooms', 'le stanze'),
    SUSPECTS.map(s => clueCard('l-' + s.id, roomGlyph(C.loc[s.id]), t(s.en, s.it), nameOf(ROOMS, C.loc[s.id])))));
  b.appendChild(group(t('Weapons seen', 'Armi viste'), t('who held what', 'chi teneva cosa'),
    SUSPECTS.map(s => clueCard('w-' + s.id, weaponGlyph(C.seen[s.id]), t(s.en, s.it), nameOf(WEAPONS, C.seen[s.id])))));
}

// the proof tree returned by folFcAsk
function proof() {
  const svg = $('proof'); svg.replaceChildren();
  const W = 960, H = 300;
  if (!result) {
    el('text', { x: W / 2, y: H / 2, class: 'frule', style: 'font-size:15px' }, svg).textContent =
      t('Accuse a guest to see the engine’s proof.', 'Accusa un ospite per vedere la prova del motore.');
    return;
  }
  const prem = result.premises;
  // root
  const rx = W / 2, ry = 40;
  const rn = el('g', { class: 'pop' }, svg);
  el('rect', { x: rx - 90, y: ry - 20, width: 180, height: 36, rx: 10, class: 'fnode root' }, rn);
  el('text', { x: rx, y: ry + 3, class: 'ftext', style: 'font-weight:600;font-size:14px' }, rn).textContent = `Guilty(${result.guilty})`;
  el('text', { x: rx, y: ry + 46, class: 'frule' }, svg).textContent =
    t('the rule fires: Motive & InRoom & MurderRoom & HadWeapon & MurderWeapon ⇒ Guilty',
      'scatta la regola: Motive & InRoom & MurderRoom & HadWeapon & MurderWeapon ⇒ Guilty');
  // premises in a row, each a two-line node (functor; arguments)
  const n = prem.length, py = 210, gap = W / (n + 1), bw = 158, bh = 44;
  prem.forEach((f, i) => {
    const px = gap * (i + 1);
    const m = f.match(/^([A-Za-z]+)\((.*)\)$/);
    const functor = m ? m[1] : f, args = m ? '(' + m[2] + ')' : '';
    el('line', { x1: rx, y1: ry + 16, x2: px, y2: py - bh / 2, class: 'flink' }, svg);
    const g = el('g', { class: 'pop', style: `animation-delay:${0.12 + i * 0.08}s` }, svg);
    el('rect', { x: px - bw / 2, y: py - bh / 2, width: bw, height: bh, rx: 9, class: 'fnode' }, g);
    el('text', { x: px, y: py - 4, class: 'ftext', style: 'font-weight:600' }, g).textContent = functor;
    el('text', { x: px, y: py + 13, class: 'ftext', style: 'font-size:10.5px;fill:var(--ink-soft)' }, g).textContent = args;
  });
}

// the FOL the engine sees: the rule, and the ground facts gathered so far
const allClueKeys = () => ['f-room', 'f-weapon', ...SUSPECTS.flatMap(s => ['m-' + s.id, 'l-' + s.id, 'w-' + s.id])];
function factKeyLit(key) {
  if (key === 'f-room') return { lit: `MurderRoom(${C.room})`, neg: false };
  if (key === 'f-weapon') return { lit: `MurderWeapon(${C.weapon})`, neg: false };
  const id = key.slice(2);
  if (key[0] === 'm') return C.motive[id] ? { lit: `Motive(${id})`, neg: false } : { lit: `¬Motive(${id})`, neg: true };
  if (key[0] === 'l') return { lit: `InRoom(${id}, ${C.loc[id]})`, neg: false };
  return { lit: `HadWeapon(${id}, ${C.seen[id]})`, neg: false };
}
function renderKB() {
  const kb = $('kb'); if (!kb) return; kb.replaceChildren();
  const rule = document.createElement('div'); rule.className = 'rule';
  const parts = CONJ.map((c, i) => `<span class="lit" data-c="${i}">${c.fn}(${c.vars.join(', ')})</span>`);
  rule.innerHTML = t('Rule: ', 'Regola: ') + parts.join('<span class="conj">∧</span>')
    + '<span class="conj">⇒</span><span class="lit" data-c="g">Guilty(x)</span>';
  kb.appendChild(rule);
  const h = document.createElement('h4'); h.textContent = t('Facts gathered', 'Fatti raccolti'); kb.appendChild(h);
  const fw = document.createElement('div'); fw.className = 'facts';
  const known = allClueKeys().filter(k => flipped.has(k) || usedKeys.has(k));
  if (!known.length) { const n = document.createElement('span'); n.className = 'none'; n.textContent = t('turn clues over to gather facts', 'gira gli indizi per raccogliere fatti'); fw.appendChild(n); }
  known.forEach(k => { const { lit, neg } = factKeyLit(k); const s = document.createElement('span'); s.className = 'fact' + (neg ? ' neg' : ''); s.dataset.lit = lit; s.textContent = lit; fw.appendChild(s); });
  kb.appendChild(fw);
}

// step through the forward chaining: each premise lights in the rule and in the
// facts, the substitution grows, then the rule fires
function animateChain() {
  clearAnim();
  const kb = $('kb'), tr = $('trace'); if (!kb || !tr) return;
  const prem = result.premises, sub = result.sub || {};
  const litConj = i => kb.querySelectorAll(`.lit[data-c="${i}"]`).forEach(e => e.classList.add('on'));
  const litFact = p => kb.querySelectorAll('.fact').forEach(e => { if (e.dataset.lit === p) e.classList.add('on'); });
  const subStr = bound => '{ ' + ['x', 'r', 'w'].filter(v => bound.has(v) && sub[v] != null).map(v => `<span class="sub">${v} ↦ ${sub[v]}</span>`).join(', ') + ' }';
  const fire = () => { kb.querySelectorAll('.lit[data-c="g"]').forEach(e => e.classList.add('on')); tr.innerHTML = t('the rule fires ⇒ ', 'la regola scatta ⇒ ') + `<b>Guilty(${result.guilty})</b> &nbsp; ` + subStr(new Set(['x', 'r', 'w'])); };
  if (reduced()) { prem.forEach(p => { const i = CONJ.findIndex(c => c.fn === functorOf(p)); if (i >= 0) litConj(i); litFact(p); }); fire(); return; }
  const bound = new Set();
  prem.forEach((p, step) => anim.push(setTimeout(() => {
    const i = CONJ.findIndex(c => c.fn === functorOf(p));
    if (i >= 0) { litConj(i); CONJ[i].vars.forEach(v => bound.add(v)); }
    litFact(p);
    tr.innerHTML = t('match ', 'combacia ') + p + ' &nbsp; ' + subStr(bound);
  }, 650 * step + 250)));
  anim.push(setTimeout(fire, 650 * prem.length + 250));
}

function accuse(id) {
  accused = id;
  result = deduce();
  // the clues the proof rests on light up and flip face-up
  usedKeys = new Set(['f-room', 'f-weapon', 'm-' + result.guilty, 'l-' + result.guilty, 'w-' + result.guilty]);
  render();
  animateChain();
}

function render() {
  clearAnim();
  board(); proof(); renderKB();
  $('score').textContent = score;
  const f = x => x;
  if (result) {
    const right = accused === result.guilty;
    $('info').textContent = right
      ? t(`Correct. ${nameOf(SUSPECTS, result.guilty)} is guilty, and you solved it with ${score} clues turned over.`,
          `Esatto. ${nameOf(SUSPECTS, result.guilty)} è colpevole, e l'hai risolto con ${score} indizi girati.`)
      : t(`Not quite: the engine proves ${nameOf(SUSPECTS, result.guilty)} is guilty, not ${nameOf(SUSPECTS, accused)}.`,
          `Non proprio: il motore dimostra che il colpevole è ${nameOf(SUSPECTS, result.guilty)}, non ${nameOf(SUSPECTS, accused)}.`);
  } else {
    $('info').textContent = t('Turn clues over, then accuse a guest.', 'Gira gli indizi, poi accusa un ospite.');
  }
  $('event').textContent = result
    ? t('The root is the deduced culprit; the leaves are the facts that matched the rule, with the guest, the room and the weapon bound to the same values.',
        'La radice è il colpevole dedotto; le foglie sono i fatti che hanno soddisfatto la regola, con l’ospite, la stanza e l’arma legati agli stessi valori.')
    : t('Each clue is a logical fact; the engine needs a motive, the murder room and the murder weapon to point at the same guest.',
        'Ogni indizio è un fatto logico; al motore servono un movente, la stanza e l’arma del delitto che puntino allo stesso ospite.');
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$('board')]).catch(() => {});
}

function revealOne() {
  // turn over the next still-hidden clue
  const keys = ['f-room', 'f-weapon', ...SUSPECTS.flatMap(s => ['m-' + s.id, 'l-' + s.id, 'w-' + s.id])];
  const next = keys.find(k => !flipped.has(k));
  if (next) { flipped.add(next); score++; render(); }
}

function newCase() { genCase(); words(); render(); }

function words() {
  document.title = t('Deductive mystery', 'Il giallo deduttivo');
  $('reveal').textContent = t('Reveal a clue', 'Scopri un indizio');
  $('newcase').textContent = t('New case', 'Nuovo caso');
}

$('reveal').onclick = revealOne;
$('newcase').onclick = newCase;
onLang(() => { words(); render(); });

genCase();
words();
render();
