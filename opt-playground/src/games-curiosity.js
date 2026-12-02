// "Curiosity killed the cat": the textbook resolution refutation (Russell and
// Norvig, chapter 9). Tuna the cat is dead; either Jack or Curiosity did it.
// Jack loves all animals, and whoever kills an animal is loved by no one, so
// the knowledge base entails that the killer is Curiosity and not Jack. Picking
// a suspect runs aima-javascript's folResolution on the clause form of the
// knowledge base: the negated goal joins the set of support, and only for
// Curiosity do the resolvents close down to the empty clause. The animated
// graph is the sub-proof walked back from that empty clause.

import { t, onLang } from './i18n.js';
import { folResolution, disjuncts, expr } from './aima-js/logic.js';

const $ = id => document.getElementById(id);
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// the knowledge base in clause (CNF) form, exactly as the resolver reads it;
// clauses 0 and 1 are the two halves of "whoever loves all animals is loved by
// someone" after Skolemisation (F and G are the Skolem functions)
const CLAUSES = [
  'Animal(F(x)) | Loves(G(x), x)',
  '~Loves(x, F(x)) | Loves(G(x), x)',
  '~Animal(z) | ~Kills(x,z) | ~Loves(y,x)',
  '~Animal(x) | Loves(Jack, x)',
  'Kills(Jack, Tuna) | Kills(Curiosity, Tuna)',
  'Cat(Tuna)',
  '~Cat(x) | Animal(x)',
];
// the readable statements, with the clauses each one yields
const FACTS = [
  { en: 'Whoever loves all animals is loved by someone.', it: 'Chi ama tutti gli animali è amato da qualcuno.', cl: [0, 1] },
  { en: 'Whoever kills an animal is loved by no one.', it: 'Chi uccide un animale non è amato da nessuno.', cl: [2] },
  { en: 'Jack loves all animals.', it: 'Jack ama tutti gli animali.', cl: [3] },
  { en: 'Jack or Curiosity killed the cat Tuna.', it: 'Jack o Curiosity ha ucciso il gatto Tuna.', cl: [4] },
  { en: 'Tuna is a cat.', it: 'Tuna è un gatto.', cl: [5] },
  { en: 'Every cat is an animal.', it: 'Ogni gatto è un animale.', cl: [6] },
];

// a clause as a pretty disjunction of literals; the resolver's fresh variables
// (v_12, ...) are renamed to the usual letters, per clause
function pretty(cl) {
  if (cl === false) return '□';
  let s = disjuncts(cl).map(String).join(' | ');
  const vars = [...new Set(s.match(/v_\d+/g) || [])];
  const names = ['x', 'y', 'z', 'w', 'u', 'v', 's', 't'];
  vars.forEach((vn, i) => { s = s.split(vn).join(names[i] || 'x' + i); });
  return s.replace(/~/g, '¬').replace(/ \| /g, ' ∨ ');
}

let suspect = 'Curiosity';
let proof;                      // { proved, nodes, links, W, H } or { proved:false }
let order, shown, timer = null;

// run the resolution proof for the chosen suspect and keep the sub-proof that
// leads back from the empty clause
function buildProof() {
  const trace = [];
  const proved = folResolution(CLAUSES, expr(`Kills(${suspect}, Tuna)`), false, 1500, false, { trace });
  if (!proved) { proof = { proved: false }; return; }
  const used = new Set(), stack = [trace.length - 1];
  while (stack.length) { const i = stack.pop(); if (used.has(i)) continue; used.add(i); (trace[i].parents || []).forEach(j => stack.push(j)); }
  const keep = [...used].sort((a, b) => a - b), byOrig = new Map();
  const nodes = keep.map((oi, k) => {
    const e = trace[oi];
    const n = {
      k, from: e.from, isEmpty: e.clause === false, label: pretty(e.clause),
      tag: e.from === 'kb' ? String(oi + 1) : e.from === 'query' ? '¬G' : null,
      par: (e.parents || []).filter(p => used.has(p)),
    };
    byOrig.set(oi, n); return n;
  });
  nodes.forEach(n => { n.parents = n.par.map(p => byOrig.get(p)); delete n.par; });
  nodes.forEach(n => { n.depth = n.parents.length ? Math.max(...n.parents.map(p => p.depth)) + 1 : 0; });
  const maxD = Math.max(...nodes.map(n => n.depth));
  const rows = [];
  nodes.forEach(n => (rows[n.depth] ||= []).push(n));
  const COL = 150, ROW = 92;
  let W = 560;
  rows.forEach(r => { W = Math.max(W, r.length * COL); });
  rows.forEach((r, d) => { const s = W / (r.length + 1); r.forEach((n, j) => { n.x = s * (j + 1); n.y = 30 + (maxD - d) * ROW; }); });
  const links = [];
  nodes.forEach(n => n.parents.forEach(p => links.push([p, n])));
  proof = { proved: true, nodes, links, W, H: 30 + (maxD + 1) * ROW };
}

// ------------------------------------------------------------------ left panel
function renderKB() {
  const kb = $('kb'); kb.replaceChildren();
  const h1 = document.createElement('h4'); h1.textContent = t('What we know', 'Cosa sappiamo'); kb.appendChild(h1);
  FACTS.forEach(f => {
    const d = document.createElement('div'); d.className = 'fact'; d.dataset.cl = f.cl.join(',');
    d.textContent = t(f.en, f.it); kb.appendChild(d);
  });
  const h2 = document.createElement('h4'); h2.textContent = t('Clauses (CNF)', 'Clausole (CNF)'); kb.appendChild(h2);
  CLAUSES.forEach((c, i) => {
    const d = document.createElement('div'); d.className = 'row'; d.dataset.ci = i;
    d.innerHTML = `<span class="tag">${i + 1}</span>${pretty(expr(c))}`; kb.appendChild(d);
  });
  const g = document.createElement('div'); g.className = 'row goal'; g.dataset.ci = 'G';
  g.innerHTML = `<span class="tag">¬G</span>¬Kills(${suspect}, Tuna)`; kb.appendChild(g);
}
function lightRows(cis) {
  $('kb').querySelectorAll('.row').forEach(r => r.classList.toggle('on', cis.has(r.dataset.ci)));
  $('kb').querySelectorAll('.fact').forEach(f => f.classList.toggle('on', f.dataset.cl.split(',').some(c => cis.has(c))));
}

// ------------------------------------------------------------------ the graph
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };

function render() {
  renderKB();
  const svg = $('tree'); svg.replaceChildren();
  if (!proof.proved) {
    svg.setAttribute('viewBox', '0 0 560 180');
    el('text', { x: 280, y: 96, class: 'nope' }, svg).textContent = t('no empty clause — not provable', 'nessuna clausola vuota — non dimostrabile');
    lightRows(new Set());
    return;
  }
  const { nodes, links, W, H } = proof;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  links.forEach(([a, b]) => {
    const ln = el('line', { x1: a.x, y1: a.y - 15, x2: b.x, y2: b.y + 15, class: 'plink' }, svg);
    ln.dataset.a = a.k; ln.dataset.b = b.k;
  });
  nodes.forEach(n => {
    const cls = 'pnode' + (n.isEmpty ? ' empty' : n.tag ? (n.tag === '¬G' ? ' goal' : ' kb') : ' res');
    const g = el('g', { class: cls, id: 'pn' + n.k }, svg);
    if (n.tag) {                                   // input clause: a small chip
      el('circle', { cx: n.x, cy: n.y, r: 15 }, g);
      el('text', { x: n.x, y: n.y + 4, class: 'chip' }, g).textContent = n.tag;
    } else {                                       // derived clause: a box
      const w = Math.max(44, n.label.length * 7.4 + 18);
      el('rect', { x: n.x - w / 2, y: n.y - 15, width: w, height: 30, rx: 8 }, g);
      el('text', { x: n.x, y: n.y + 4 }, g).textContent = n.label;
    }
  });
  applyShown();
}
function applyShown() {
  const svg = $('tree');
  proof.nodes.forEach(n => svg.querySelector('#pn' + n.k).classList.toggle('show', shown.has(n.k)));
  svg.querySelectorAll('.plink').forEach(l => l.classList.toggle('show', shown.has(+l.dataset.a) && shown.has(+l.dataset.b)));
}

// ------------------------------------------------------------------ transport
function stepDone() { return !proof.proved || shown.size >= proof.nodes.length; }
function step() {
  if (stepDone()) { stop(); return false; }
  const n = order[shown.size - baseCount];     // step only through derived nodes
  shown.add(n.k);
  const g = $('tree').querySelector('#pn' + n.k);
  g.classList.add('show'); if (!reduced()) { g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
  applyShown();
  // light the parents in the graph and the input clauses among them
  const pcis = new Set(n.parents.filter(p => p.tag).map(p => p.tag === '¬G' ? 'G' : String(+p.tag - 1)));
  lightRows(pcis);
  $('tree').querySelectorAll('.pnode').forEach(e => e.classList.remove('lit'));
  n.parents.forEach(p => $('tree').querySelector('#pn' + p.k).classList.add('lit'));
  $('event').textContent = n.isEmpty
    ? t('Empty clause □: a contradiction, so Kills(Curiosity, Tuna) holds — Curiosity killed the cat.',
        'Clausola vuota □: una contraddizione, quindi vale Kills(Curiosity, Tuna) — Curiosity ha ucciso il gatto.')
    : t(`resolve two clauses: ${n.label}`, `risolvo due clausole: ${n.label}`);
  if (stepDone()) { stop(); verdict(); }
  return true;
}
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); if (stepDone()) reset(); $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { if (!step()) stop(); }, 1000); }

let baseCount = 0;
function reset() {
  stop(); buildProof();
  shown = new Set();
  if (proof.proved) {
    const base = proof.nodes.filter(n => n.depth === 0);
    baseCount = base.length;
    base.forEach(n => shown.add(n.k));                 // the clauses are given at once
    order = proof.nodes.filter(n => n.depth > 0);      // steps resolve pairs
  } else { baseCount = 0; order = []; }
  render();
  $('tree').querySelectorAll('.pnode').forEach(e => e.classList.remove('lit'));
  lightRows(new Set());
  $('info').textContent = t(
    'Resolution refutation: the negated goal ¬G is added to the clauses, and pairs are resolved; reaching the empty clause □ proves the goal.',
    'Refutazione per risoluzione: si aggiunge alle clausole l’obiettivo negato ¬G e si risolvono le coppie; arrivare alla clausola vuota □ dimostra l’obiettivo.');
  $('event').textContent = proof.proved
    ? t('The clauses are shown; press Step to resolve pairs up to □.', 'Le clausole sono mostrate; premi Passo per risolvere le coppie fino a □.')
    : t(`The set of support saturates without □: the knowledge base does not entail Kills(${suspect}, Tuna).`,
        `L’insieme di supporto satura senza □: la base non implica Kills(${suspect}, Tuna).`);
  setSuspectCards(false);
}
function verdict() {
  lightRows(new Set());
  setSuspectCards(true);
}

// ------------------------------------------------------------------ suspects
function setSuspectCards(done) {
  document.querySelectorAll('.suspect').forEach(c => {
    const who = c.dataset.who;
    c.classList.toggle('sel', who === suspect);
    c.classList.toggle('guilty', done && proof.proved && who === suspect);
    c.classList.toggle('cleared', done && proof.proved && who !== suspect);
  });
}
function pick(who) { if (who === suspect) return; suspect = who; reset(); }

function words() {
  document.title = t('Curiosity killed the cat', 'La curiosità uccise il gatto');
  $('step').textContent = t('Step', 'Passo'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
  document.querySelectorAll('.suspect .q').forEach(q => {
    q.textContent = q.closest('.suspect').dataset.who === 'Jack' ? t('Jack', 'Jack') : t('Curiosity', 'Curiosity');
  });
}

document.querySelectorAll('.suspect').forEach(c => c.onclick = () => pick(c.dataset.who));
$('step').onclick = step; $('play').onclick = play; $('reset').onclick = reset;
words();
onLang(() => { words(); render(); });
reset();
