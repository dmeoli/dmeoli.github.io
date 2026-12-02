// Approximate inference in a Bayesian network by sampling (Russell and Norvig,
// chapter 13), on the burglary-alarm network of aima-javascript. One can pin
// evidence on the nodes and pick the query variable; each sample is drawn by
// walking the network top to bottom, reading each node's conditional
// probability table, and the running estimate of P(query | evidence) is plotted
// against the exact posterior that enumerationAsk computes. Three samplers are
// shown: rejection sampling (keep the prior samples that match the evidence),
// likelihood weighting (fix the evidence and weight each sample by its
// likelihood), and Gibbs sampling (resample one non-evidence variable from its
// Markov blanket at a time).

import { t, onLang } from './i18n.js';
import { burglary as BN, enumerationAsk } from './aima-js/probability.js';
// a plain source of uniform randomness: the weak LCG that aima's RNG(seed) runs
// biases these rare joint events (it under-counts JohnCalls & MaryCalls), which
// would stop the estimate from reaching the exact posterior, so Math.random is used
const rng = { random: Math.random };

const $ = id => document.getElementById(id);
const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NODES = BN.nodes.map(n => n.variable);                 // topological order
const SYM = { Burglary: 'B', Earthquake: 'E', Alarm: 'A', JohnCalls: 'J', MaryCalls: 'M' };
const LABEL = {
  Burglary: ['Burglary', 'Furto'], Earthquake: ['Earthquake', 'Terremoto'], Alarm: ['Alarm', 'Allarme'],
  JohnCalls: ['John calls', 'John chiama'], MaryCalls: ['Mary calls', 'Mary chiama'],
};
const POS = { Burglary: [120, 54], Earthquake: [330, 54], Alarm: [225, 168], JohnCalls: [120, 286], MaryCalls: [330, 286] };
const node = v => BN.variableNode(v);
const lit = (v, val) => (val ? '' : '¬') + SYM[v].toLowerCase();

// parent-value combinations of a node, in a stable order, as [{vals:{par:bool}, key, pTrue}]
function cptRows(v) {
  const n = node(v), ps = n.parents, rows = [];
  const total = 1 << ps.length;
  for (let m = total - 1; m >= 0; m--) {                      // true,true ... false,false
    const vals = {}; ps.forEach((p, i) => { vals[p] = !!(m & (1 << (ps.length - 1 - i))); });
    rows.push({ vals, pTrue: n.p(true, vals) });
  }
  return rows;
}
function rowKey(v, event) { return node(v).parents.map(p => event[p]).join(','); }

// ------------------------------------------------------------------ state
let method = 'likelihood';
let query = 'Burglary';
let evidence = { JohnCalls: true, MaryCalls: true };
let W, exact, curve, drawn, gibbsState = null;

function reset(keepMethod) {
  W = { true: 0, false: 0 };        // accumulated weight (or count) per query value
  curve = [];
  drawn = 0;
  gibbsState = null;
  try { exact = enumerationAsk(query, evidence, BN).get(true); } catch { exact = null; }
  stop();
  lastEvent = null;
  render();
  stats();
  chart();
  $('event').textContent = t('Press Step to draw one sample in detail, or Play to stream many.',
    'Premi Passo per un campione in dettaglio, o Avvia per farne scorrere molti.');
}

// ------------------------------------------------------------------ sampling
// draw one sample; returns { steps, event, weight, counts(bool), accepted }
function drawSample() {
  if (method === 'gibbs') return gibbsStep();
  const ev = method === 'likelihood' ? { ...evidence } : {};
  let w = 1; const steps = [];
  for (const v of NODES) {
    const n = node(v);
    if (method === 'likelihood' && v in evidence) {
      const f = n.p(evidence[v], ev); w *= f;
      steps.push({ v, kind: 'evidence', value: evidence[v], factor: f });
    } else {
      const pt = n.p(true, ev), val = rng.random() < pt; ev[v] = val;
      steps.push({ v, kind: 'sample', value: val, pTrue: pt });
    }
  }
  if (method === 'rejection') {
    const ok = NODES.every(v => !(v in evidence) || ev[v] === evidence[v]);
    return { steps, event: ev, weight: 1, accepted: ok };
  }
  return { steps, event: ev, weight: w, accepted: true };
}

// Gibbs: keep a full assignment; resample one non-evidence variable from its Markov blanket
function gibbsVars() { return NODES.filter(v => !(v in evidence)); }
function markovTrue(v, ev) {
  const n = node(v);
  const p1 = n.p(true, ev), p0 = n.p(false, ev);
  let w1 = p1, w0 = p0;
  for (const c of n.children) { const cv = ev[c.variable]; w1 *= c.p(cv, { ...ev, [v]: true }); w0 *= c.p(cv, { ...ev, [v]: false }); }
  return w1 / (w1 + w0);
}
function gibbsStep() {
  const vars = gibbsVars();
  if (!gibbsState) { gibbsState = { ...evidence }; for (const v of vars) gibbsState[v] = rng.random() < 0.5; }
  const v = vars[Math.floor(rng.random() * vars.length)];
  const pt = markovTrue(v, gibbsState), val = rng.random() < pt;
  gibbsState[v] = val;
  const steps = NODES.map(u => ({ v: u, kind: u in evidence ? 'evidence' : u === v ? 'resample' : 'held', value: gibbsState[u], pTrue: u === v ? pt : undefined }));
  return { steps, event: { ...gibbsState }, weight: 1, accepted: true, pick: v };
}

function tally(s) {
  if (!s.accepted) return;
  const val = s.event[query];
  W[val] += s.weight;
  const est = W.true + W.false > 0 ? W.true / (W.true + W.false) : null;
  curve.push(est);
}
const total = () => W.true + W.false;

// ------------------------------------------------------------------ one detailed step (animated)
let lastEvent = null, timer = null;
function step() {
  const s = drawSample(); lastEvent = s; drawn++; tally(s);
  render(s);
  animate(s);
  stats(); chart();
  return s;
}
function animate(s) {
  const svg = $('net');
  svg.querySelectorAll('.bn-node').forEach(g => g.classList.remove('lit'));
  $('cpt').querySelectorAll('tr').forEach(r => r.classList.remove('on'));
  if (reduced()) { s.steps.forEach(st => mark(st)); narrate(s); return; }
  let i = 0;
  const run = () => {
    if (i >= s.steps.length) { narrate(s); return; }
    const st = s.steps[i++]; mark(st);
    $('event').textContent = stepText(st, s);
    setTimeout(run, 360);
  };
  run();
}
function mark(st) {
  const g = $('net').querySelector('#bn-' + st.v); if (g) { g.classList.add('lit'); }
  const key = rowKey(st.v, lastEvent ? lastEvent.event : {});
  const tr = $('cpt').querySelector(`tr[data-node="${st.v}"][data-key="${key}"]`);
  $('cpt').querySelectorAll(`tr[data-node="${st.v}"]`).forEach(r => r.classList.remove('on'));
  if (tr) tr.classList.add('on');
}

// ------------------------------------------------------------------ Play: fast batches, no per-node animation
function batch(k) { for (let i = 0; i < k; i++) { const s = drawSample(); lastEvent = s; drawn++; tally(s); } render(lastEvent); stats(); chart(); }
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() {
  if (timer) return stop();
  $('play').textContent = t('Pause', 'Pausa');
  const k = method === 'rejection' ? 300 : 40;              // rejection discards most, so draw more per tick
  timer = setInterval(() => { batch(k); if (curve.length >= 5000 || drawn >= 120000) stop(); }, 90);
}

// ------------------------------------------------------------------ drawing
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const EDGES = [['Burglary', 'Alarm'], ['Earthquake', 'Alarm'], ['Alarm', 'JohnCalls'], ['Alarm', 'MaryCalls']];

function render(s) {
  const svg = $('net'); svg.replaceChildren(); svg.setAttribute('viewBox', '0 0 450 340');
  const defs = el('defs', {}, svg);
  const mk = el('marker', { id: 'ah', markerWidth: 8, markerHeight: 8, refX: 7, refY: 3, orient: 'auto' }, defs);
  el('path', { d: 'M0,0 L7,3 L0,6 Z', fill: 'var(--ink-soft)' }, mk);
  EDGES.forEach(([a, b]) => {
    const [ax, ay] = POS[a], [bx, by] = POS[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    el('line', { x1: ax + ux * 34, y1: ay + uy * 22, x2: bx - ux * 40, y2: by - uy * 26, class: 'bn-edge', 'marker-end': 'url(#ah)' }, svg);
  });
  for (const v of NODES) {
    const [x, y] = POS[v];
    const isEv = v in evidence, isQ = v === query;
    const val = s && s.event ? s.event[v] : undefined;
    const g = el('g', { id: 'bn-' + v, class: 'bn-node' + (isEv ? ' ev' : '') + (isQ ? ' q' : ''), transform: `translate(${x},${y})`, style: 'cursor:pointer' }, svg);
    g.addEventListener('click', () => cycle(v));
    el('rect', { x: -52, y: -24, width: 104, height: 48, rx: 11, class: 'bn-box' + (val === undefined ? '' : val ? ' tval' : ' fval') }, g);
    el('text', { x: 0, y: -4, class: 'bn-name' }, g).textContent = t(LABEL[v][0], LABEL[v][1]);
    const tag = el('text', { x: 0, y: 14, class: 'bn-val' }, g);
    tag.textContent = isEv ? (evidence[v] ? SYM[v].toLowerCase() : '¬' + SYM[v].toLowerCase()) + ' ✓'
      : val === undefined ? '' : (val ? '' : '¬') + SYM[v].toLowerCase();
    if (isQ) el('text', { x: 0, y: -31, class: 'bn-role' }, g).textContent = '?';
  }
}

function renderCPT() {
  const box = $('cpt'); box.replaceChildren();
  for (const v of NODES) {
    const n = node(v), tbl = document.createElement('table'); tbl.className = 'cpt';
    const cap = document.createElement('caption');
    cap.innerHTML = `<b>${t(LABEL[v][0], LABEL[v][1])}</b> &nbsp; <span class="mono">P(${SYM[v]}${n.parents.length ? ' | ' + n.parents.map(p => SYM[p]).join(',') : ''})</span>`;
    tbl.appendChild(cap);
    cptRows(v).forEach(r => {
      const tr = document.createElement('tr'); tr.dataset.node = v;
      tr.dataset.key = n.parents.map(p => r.vals[p]).join(',');
      const cond = n.parents.map(p => lit(p, r.vals[p])).join(' ');
      tr.innerHTML = `<td class="cond">${cond || '—'}</td><td class="pr">${r.pTrue.toFixed(3)}</td>`;
      tbl.appendChild(tr);
    });
    box.appendChild(tbl);
  }
}

function stats() {
  const est = total() > 0 ? W.true / total() : null;
  $('n').textContent = curve.length;
  $('nlabel').textContent = method === 'rejection' ? t(`kept of ${drawn} drawn`, `tenuti su ${drawn} estratti`)
    : method === 'gibbs' ? t('Gibbs steps', 'passi di Gibbs') : t('samples', 'campioni');
  $('est').textContent = est === null ? '—' : est.toFixed(3);
  $('exact').textContent = exact === null ? '—' : exact.toFixed(3);
  $('err').textContent = est === null || exact === null ? '' : '±' + Math.abs(est - exact).toFixed(3);
  // formula panel
  const F = $('formula');
  const q = SYM[query], ev = Object.keys(evidence).map(v => lit(v, evidence[v])).join(' ');
  if (method === 'rejection') F.innerHTML = fml(
    `P(${q} | ${ev}) \\approx \\dfrac{N(${q},\\,${ev})}{N(${ev})}`,
    `\\text{keep prior samples with } ${ev};\\; N(${ev})=${total()}`);
  else if (method === 'likelihood') F.innerHTML = fml(
    `P(${q} | ${ev}) \\approx \\dfrac{\\sum_{s:\\,${q}} w(s)}{\\sum_s w(s)}`,
    `w=\\!\\!\\prod_{e\\in\\{${ev}\\}}\\!\\!P(e\\,|\\,parents);\\;\\textstyle\\sum w=${(total()).toFixed(2)}`);
  else F.innerHTML = fml(
    `P(${q} | ${ev}) \\approx \\dfrac{\\#\\{${q}\\}}{\\#\\text{steps}}`,
    `\\text{resample } x_i \\sim P(x_i \\,|\\, mb(x_i))`);
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([F]).catch(() => {});
}
const fml = (a, b) => `\\(${a}\\)<br><span class="sub">\\(${b}\\)</span>`;

function chart() {
  const svg = $('chart'); svg.replaceChildren();
  const w = 440, h = 150, pad = 28; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  // axes
  el('line', { x1: pad, y1: 10, x2: pad, y2: h - 20, class: 'ax' }, svg);
  el('line', { x1: pad, y1: h - 20, x2: w - 6, y2: h - 20, class: 'ax' }, svg);
  const Y = p => 10 + (1 - p) * (h - 30);
  [0, 0.5, 1].forEach(p => { el('line', { x1: pad, y1: Y(p), x2: w - 6, y2: Y(p), class: 'grid' }, svg); el('text', { x: pad - 5, y: Y(p) + 3, class: 'yt' }, svg).textContent = p; });
  if (exact !== null) { el('line', { x1: pad, y1: Y(exact), x2: w - 6, y2: Y(exact), class: 'exact' }, svg); el('text', { x: w - 8, y: Y(exact) - 4, class: 'et' }, svg).textContent = t('exact', 'esatto') + ' ' + exact.toFixed(3); }
  const pts = curve.filter(e => e !== null);
  if (pts.length > 1) {
    const n = pts.length, X = i => pad + (i / (n - 1)) * (w - pad - 6);
    el('polyline', { points: pts.map((e, i) => `${X(i)},${Y(e)}`).join(' '), class: 'line' }, svg);
  }
  el('text', { x: w - 6, y: h - 6, class: 'xt' }, svg).textContent = t('samples →', 'campioni →');
}

function narrate(s) {
  if (s.accepted === false) { $('event').textContent = t(`sample ${sampleStr(s)} rejected: it does not match the evidence.`, `campione ${sampleStr(s)} scartato: non combacia con l’evidenza.`); return; }
  if (method === 'likelihood') $('event').textContent = t(`sample ${sampleStr(s)}, weight w=${s.weight.toFixed(4)} added to ${lit(query, s.event[query])}.`, `campione ${sampleStr(s)}, peso w=${s.weight.toFixed(4)} aggiunto a ${lit(query, s.event[query])}.`);
  else if (method === 'gibbs') $('event').textContent = t(`resampled ${SYM[s.pick]}; state ${sampleStr(s)} counts for ${lit(query, s.event[query])}.`, `ricampiono ${SYM[s.pick]}; lo stato ${sampleStr(s)} conta per ${lit(query, s.event[query])}.`);
  else $('event').textContent = t(`sample ${sampleStr(s)} kept for ${lit(query, s.event[query])}.`, `campione ${sampleStr(s)} tenuto per ${lit(query, s.event[query])}.`);
}
const sampleStr = s => NODES.map(v => lit(v, s.event[v])).join(' ');
function stepText(st, s) {
  const cond = node(st.v).parents.map(p => lit(p, s.event[p])).join(', ');
  if (st.kind === 'evidence') return t(`${SYM[st.v]} is evidence ${lit(st.v, st.value)}: ×P(${lit(st.v, st.value)}${cond ? ' | ' + cond : ''})=${st.factor.toFixed(3)}`, `${SYM[st.v]} è evidenza ${lit(st.v, st.value)}: ×P(${lit(st.v, st.value)}${cond ? ' | ' + cond : ''})=${st.factor.toFixed(3)}`);
  if (st.kind === 'held') return t(`${SYM[st.v]} held at ${lit(st.v, st.value)}`, `${SYM[st.v]} fermo a ${lit(st.v, st.value)}`);
  const pv = st.pTrue !== undefined ? st.pTrue : 0;
  const shown = st.value ? pv : 1 - pv;
  const verb = st.kind === 'resample' ? t('resample', 'ricampiono') : t('sample', 'campiono');
  return `${verb} ${SYM[st.v]}: P(${lit(st.v, st.value)}${cond ? ' | ' + cond : ''})=${shown.toFixed(3)} → ${lit(st.v, st.value)}`;
}

// ------------------------------------------------------------------ interaction
function cycle(v) {
  stop();
  if (v === query) return;
  if (!(v in evidence)) evidence[v] = true;
  else if (evidence[v] === true) evidence[v] = false;
  else delete evidence[v];
  reset();
}
function setQuery(v) { stop(); if (v in evidence) delete evidence[v]; query = v; reset(); }
function setMethod(m) { stop(); method = m; reset(); }

function words() {
  document.title = t('Bayesian network sampling', 'Campionamento su rete bayesiana');
  $('step').textContent = t('Step', 'Passo'); $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia'); $('reset').textContent = t('Reset', 'Ricomincia');
  for (const o of $('method').options) o.textContent = { rejection: t('Rejection sampling', 'Campionamento con rifiuto'), likelihood: t('Likelihood weighting', 'Pesatura di verosimiglianza'), gibbs: t('Gibbs sampling', 'Campionamento di Gibbs') }[o.value];
  const qs = $('qsel'); const cur = qs.value || query; qs.replaceChildren();
  NODES.forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = t(LABEL[v][0], LABEL[v][1]); qs.appendChild(o); }); qs.value = cur;
  renderCPT();
  if (W) { render(lastEvent); stats(); chart(); }   // state exists only after the first reset()
}

$('method').value = method;
$('method').onchange = e => setMethod(e.target.value);
$('qsel').onchange = e => setQuery(e.target.value);
$('step').onclick = () => { stop(); step(); };
$('play').onclick = play;
$('reset').onclick = () => reset();
onLang(words);
words();
reset();
