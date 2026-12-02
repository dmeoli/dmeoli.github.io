// The textbook first-order proof that Colonel West is a criminal (Russell and
// Norvig, chapter 9), played both ways on the crime knowledge base: forward
// chaining fires the rules on the facts up to Criminal(West), backward chaining
// breaks that goal into subgoals down to the facts. The proof tree and the order
// come from aima-javascript's folFcAsk and folBcAsk.

import { t, onLang } from './i18n.js';
import { crimeKb, folFcAsk, expr } from './aima-js/logic.js';

const $ = id => document.getElementById(id);
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const functorOf = s => (s.match(/^([A-Za-z]+)/) || [])[1];

// the knowledge base as shown (rules by the predicate they conclude, and facts)
const RULES = [
  { fn: 'Criminal', txt: 'American(x) ∧ Weapon(y) ∧ Sells(x,y,z) ∧ Hostile(z) ⇒ Criminal(x)' },
  { fn: 'Sells', txt: 'Missile(x) ∧ Owns(Nono,x) ⇒ Sells(West,x,Nono)' },
  { fn: 'Weapon', txt: 'Missile(x) ⇒ Weapon(x)' },
  { fn: 'Hostile', txt: 'Enemy(x,America) ⇒ Hostile(x)' },
];
const FACTS = ['American(West)', 'Missile(M1)', 'Owns(Nono,M1)', 'Enemy(Nono,America)'];

// build the ground proof tree from the forward-chaining trace
let root, nodes, links, maxDepth, leaves;
function buildProof() {
  const kb = crimeKb(), trace = [];
  for (const _ of folFcAsk(kb, expr('Criminal(x)'), { trace })) { }
  const prem = new Map();
  trace.forEach(e => prem.set(String(e.fact), e.premises.map(String)));
  let uid = 0;
  const mk = label => ({ id: uid++, label, derived: prem.has(label), children: (prem.get(label) || []).map(mk) });
  root = mk('Criminal(West)');
  // layout: leaves on a row, each internal node centred over its children
  nodes = []; links = []; let slot = 0; maxDepth = 0;
  (function place(n, d) {
    n.depth = d; maxDepth = Math.max(maxDepth, d);
    if (!n.children.length) n.slot = slot++;
    else { n.children.forEach(c => place(c, d + 1)); n.slot = (n.children[0].slot + n.children.at(-1).slot) / 2; }
    nodes.push(n); n.children.forEach(c => links.push([n, c]));
  })(root, 0);
  leaves = slot;
}

const pre = n => [n, ...n.children.flatMap(pre)];        // root first  -> backward
const post = n => [...n.children.flatMap(post), n];      // leaves first -> forward

let order, shown, timer = null;

// ------------------------------------------------------------------ drawing
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const SP = 176, cx = n => 60 + n.slot * SP, cy = n => 34 + n.depth * 96;

function renderKB() {
  const kb = $('kb'); kb.replaceChildren();
  const h1 = document.createElement('h4'); h1.textContent = t('Rules', 'Regole'); kb.appendChild(h1);
  RULES.forEach(r => { const d = document.createElement('div'); d.className = 'row'; d.dataset.fn = r.fn; d.textContent = r.txt; kb.appendChild(d); });
  const h2 = document.createElement('h4'); h2.textContent = t('Facts', 'Fatti'); kb.appendChild(h2);
  const f = document.createElement('div'); f.className = 'row'; f.textContent = FACTS.join('    '); kb.appendChild(f);
}

function render() {
  renderKB();
  const svg = $('tree'); svg.replaceChildren();
  const W = Math.max(640, leaves * SP), H = (maxDepth + 1) * 96 + 20;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  links.forEach(([a, b]) => {
    const ln = el('line', { x1: cx(a), y1: cy(a) + 14, x2: cx(b), y2: cy(b) - 16, class: 'plink' }, svg);
    ln.dataset.a = a.id; ln.dataset.b = b.id;
  });
  nodes.forEach(n => {
    const g = el('g', { class: 'pnode' + (n === root ? ' root' : n.derived ? '' : ' leaf'), id: 'pn' + n.id }, svg);
    const w = Math.max(84, n.label.length * 7.3 + 16);
    el('rect', { x: cx(n) - w / 2, y: cy(n) - 16, width: w, height: 32, rx: 8 }, g);
    el('text', { x: cx(n), y: cy(n) + 4 }, g).textContent = n.label;
  });
  applyShown();
}

function applyShown() {
  const svg = $('tree');
  nodes.forEach(n => svg.querySelector('#pn' + n.id).classList.toggle('show', shown.has(n.id)));
  svg.querySelectorAll('.plink').forEach(l => l.classList.toggle('show', shown.has(+l.dataset.a) && shown.has(+l.dataset.b)));
}

function highlightRule(fn) { $('kb').querySelectorAll('.row').forEach(r => r.classList.toggle('on', !!fn && r.dataset.fn === fn)); }

function stepDone() { return shown.size >= nodes.length; }
function step() {
  if (stepDone()) { stop(); return false; }
  const n = order[shown.size];
  shown.add(n.id);
  const g = $('tree').querySelector('#pn' + n.id);
  g.classList.add('show'); if (!reduced()) { g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
  applyShown();
  highlightRule(n.derived ? functorOf(n.label) : null);
  const fc = $('mode').value === 'fc';
  $('event').textContent = n.derived
    ? (fc ? t(`fire a rule: from the facts, derive ${n.label}`, `scatta una regola: dai fatti si deriva ${n.label}`)
          : t(`to prove ${n.label}, apply its rule and prove its premises`, `per dimostrare ${n.label}, si applica la sua regola e si provano le premesse`))
    : t(`${n.label} is a known fact`, `${n.label} è un fatto noto`);
  if (stepDone()) { stop(); $('event').textContent = t('Proved: Colonel West is a criminal.', 'Dimostrato: il colonnello West è un criminale.'); highlightRule(null); }
  return true;
}
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); if (stepDone()) reset(); $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { if (!step()) stop(); }, 900); }
function reset() {
  stop();
  order = ($('mode').value === 'fc' ? post(root) : pre(root));
  shown = new Set();
  render(); highlightRule(null);
  $('event').textContent = t('Press Step to run the proof.', 'Premi Passo per eseguire la prova.');
  $('info').textContent = $('mode').value === 'fc'
    ? t('Forward chaining: the facts are the leaves; each rule fires upward until the goal at the root.', 'Concatenazione in avanti: i fatti sono le foglie; ogni regola scatta verso l’alto fino all’obiettivo alla radice.')
    : t('Backward chaining: the goal is the root; it splits into subgoals down to the facts.', 'Concatenazione all’indietro: l’obiettivo è la radice; si scompone in sotto-obiettivi fino ai fatti.');
}

function words() {
  document.title = t('Colonel West', 'Il colonnello West');
  for (const o of $('mode').options) o.textContent = o.value === 'fc' ? t('Forward chaining', 'In avanti') : t('Backward chaining', 'All’indietro');
  $('step').textContent = t('Step', 'Passo'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
}

buildProof();
words();
onLang(() => { words(); render(); highlightRule(null); });
$('mode').onchange = reset;
$('step').onclick = step; $('play').onclick = play; $('reset').onclick = reset;
reset();
