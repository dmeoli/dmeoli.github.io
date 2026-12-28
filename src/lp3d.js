// Scene C in three variables: the polytope of max c.x, A x <= b, x >= 0, drawn
// in 3D; the simplex walking its edges (Dantzig's or Bland's rule) with the
// basis and the reduced costs, the barrier method along the central path, the
// level plane c.x = z following the current point. The algebra is in
// lp3-core.js, checked against vertex enumeration by tests/lp3d.html.

import * as THREE from 'three';
import { stage3d, rod, ball, clear, label } from './stage3d.js?v=ffc082e';
import { instances, randomInstance, geometry, simplex, barrier, bruteOpt, dot, varName, cons } from './lp3-core.js?v=ffc082e';
import { setTex } from './tex.js?v=ffc082e';
import { t, onLang } from './i18n.js?v=ffc082e';

const $ = id => document.getElementById(id);
const fmt = v => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(3));
const vec = x => `(${x.map(fmt).join(', ')})`;
let P, Geo, opt, sc, steps, B, k = 0, timer = null, seed = 7;
let mode = 'simplex', rule = 'dantzig';
// the moving point: a polyline in display coordinates, run through in `dur` s
let anim = null, here = [0, 0, 0];

const S = stage3d($('stage'), { camera: [3.0, 2.15, 1.85], target: [0.45, 0.45, 0.38], aspect: 0.85, onTheme: build, onFrame });
const fixed = new THREE.Group(), moving = new THREE.Group();
S.content.add(fixed, moving);
let marker = null, level = null;

// display coordinates: every axis to [0, 1] when the extents differ a lot (the
// Klee-Minty cube spans 5, 25 and 125), one common scale otherwise
const D = x => x.map((v, j) => v / sc[j]);
const X = u => u.map((v, j) => v * sc[j]);

function load() {
  stop();
  const key = $('inst').value;
  P = instances[key].random ? randomInstance(seed, 5) : instances[key];
  $('regen').hidden = !instances[key].random;
  Geo = geometry(P); opt = bruteOpt(P);
  const ext = [0, 1, 2].map(j => Math.max(1e-9, ...Geo.V.map(v => v.x[j])));
  sc = Math.max(...ext) / Math.min(...ext) > 3 ? ext : ext.map(() => Math.max(...ext));
  build();
  reset();
}

function reset() {
  stop();
  k = 0; anim = null;
  if (mode === 'simplex') { steps = simplex(P, rule); here = D(steps[0].x); }
  else { B = barrier(P, { tol: 1e-6 }); here = D(B.dense[0].x); }
  drawPath(); show();
}

// the parts that do not move: faces, edges, vertices, optimum, objective, axes
function build() {
  if (!P) return;
  clear(fixed);
  const col = S.colors;
  const pos = [];
  for (const f of Geo.faces) {
    const p = f.poly.map(i => D(Geo.V[i].x));
    for (let t = 1; t + 1 < p.length; t++) pos.push(...p[0], ...p[t], ...p[t + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  fixed.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col.accent2, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })));
  const em = new THREE.MeshBasicMaterial({ color: col.accent2 });
  for (const [i, j] of Geo.edges) fixed.add(rod(D(Geo.V[i].x), D(Geo.V[j].x), 0.005, em));
  const vm = new THREE.MeshLambertMaterial({ color: col.soft });
  for (const v of Geo.V) fixed.add(ball(D(v.x), 0.013, vm));
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), new THREE.MeshLambertMaterial({ color: col.accent, emissive: col.accent, emissiveIntensity: 0.3 }));
  star.position.set(...D(opt.x));
  fixed.add(star);
  // the objective: the gradient of c.x in display coordinates, c_j sc_j
  const dc = new THREE.Vector3(...P.c.map((v, j) => v * sc[j])).normalize();
  const a0 = new THREE.Vector3(1.0, -0.25, 0.1), a1 = a0.clone().addScaledVector(dc, 0.32);
  const am = new THREE.MeshBasicMaterial({ color: col.ink });
  fixed.add(rod(a0.toArray(), a1.toArray(), 0.008, am));
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 14), am);
  head.position.copy(a1); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dc);
  fixed.add(head);
  const cl = label('c', col.ink, 0.07); cl.position.copy(a1).addScaledVector(dc, 0.08); fixed.add(cl);
  // the extent of each axis, as a tick value
  for (let j = 0; j < 3; j++) {
    const e = [0, 0, 0]; e[j] = 1;
    const t = label(fmt(sc[j]), col.soft, 0.06);
    t.position.set(...e.map((v, d) => v + (d === 2 && j !== 2 ? -0.05 : 0) + (j === 2 && d === 0 ? -0.07 : 0)));
    fixed.add(t);
  }
  S.setAxes({ origin: [0, 0, 0], ends: [[1.25, 0, 0], [0, 1.25, 0], [0, 0, 1.2]], names: ['x1', 'x2', 'x3'], size: 0.09 });
  drawPath();
}

// the parts that follow the method: the trail, the central path, the marker
function drawPath() {
  clear(moving);
  if (!P || (mode === 'simplex' ? !steps : !B)) return;
  const col = S.colors;
  marker = ball(here, 0.03, new THREE.MeshLambertMaterial({ color: col.gold, emissive: col.gold, emissiveIntensity: 0.35 }));
  moving.add(marker);
  const tm = new THREE.MeshLambertMaterial({ color: col.accent });
  if (mode === 'simplex') {
    // the edges walked so far, the last one up to the moving point
    const pts = steps.slice(0, k + 1).map(s => D(s.x));
    if (anim) pts[pts.length - 1] = here;
    const gm = new THREE.MeshLambertMaterial({ color: col.gold, emissive: col.gold, emissiveIntensity: 0.3 });
    // the edge of the last pivot in gold, the earlier ones in violet
    for (let i = 0; i + 1 < pts.length; i++) moving.add(rod(pts[i], pts[i + 1], i + 2 === pts.length ? 0.016 : 0.012, i + 2 === pts.length ? gm : tm));
    pts.forEach(p => moving.add(ball(p, 0.018, tm)));
    // the face of the constraint that the last pivot made tight (the variable
    // that left the basis is zero on it): the ratio test stopped the walk there
    if (k > 0) {
      const m = P.A.length, lv = steps[k].leave, q = lv < 3 ? m + lv : lv - 3, f = Geo.faces.find(f => f.k === q);
      if (f) {
        const p = f.poly.map(i => D(Geo.V[i].x)), pos = [];
        for (let t = 1; t + 1 < p.length; t++) pos.push(...p[0], ...p[t], ...p[t + 1]);
        const fg = new THREE.BufferGeometry();
        fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        fg.computeVertexNormals();
        moving.add(new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ color: col.accent, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })));
        for (let i = 0; i < p.length; i++) moving.add(rod(p[i], p[(i + 1) % p.length], 0.007, gm));
      }
    }
  } else {
    const curve = B.dense.map(p => new THREE.Vector3(...D(p.x)));
    moving.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve), 200, 0.006, 8, false),
      new THREE.MeshLambertMaterial({ color: col.ink, transparent: true, opacity: 0.35 })));
    const idx = B.iters.slice(0, k + 1).map(i => B.dense[i].x);
    idx.forEach(x => moving.add(ball(D(x), 0.016, tm)));
    const ac = ball(D(B.dense[0].x), 0.022, new THREE.MeshLambertMaterial({ color: col.soft }));
    moving.add(ac);
  }
  level = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: col.gold, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  moving.add(level);
  placeLevel();
}

// the plane c.x = z through the moving point, cut by a box a little larger
// than the polytope
function placeLevel() {
  if (!level) return;
  level.visible = $('level').checked;
  const n = P.c.map((v, j) => v * sc[j]), d = dot(n, here), lo = -0.05, hi = 1.12, pts = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(b => [b & 1 ? hi : lo, b & 2 ? hi : lo, b & 4 ? hi : lo]);
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) {
    const diff = corners[a].filter((v, i) => v !== corners[b][i]).length;
    if (diff !== 1) continue;
    const fa = dot(n, corners[a]) - d, fb = dot(n, corners[b]) - d;
    if (fa * fb > 0 || fa === fb) continue;
    const t = fa / (fa - fb);
    pts.push(corners[a].map((v, i) => v + t * (corners[b][i] - v)));
  }
  if (pts.length < 3) { level.geometry.dispose(); level.geometry = new THREE.BufferGeometry(); return; }
  const cen = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / pts.length);
  const N = new THREE.Vector3(...n).normalize(), U = new THREE.Vector3(...pts[0]).sub(new THREE.Vector3(...cen)).normalize(), W = N.clone().cross(U);
  const ang = p => { const v = new THREE.Vector3(...p).sub(new THREE.Vector3(...cen)); return Math.atan2(v.dot(W), v.dot(U)); };
  pts.sort((p, q) => ang(p) - ang(q));
  const pos = [];
  for (let t = 1; t + 1 < pts.length; t++) pos.push(...pts[0], ...pts[t], ...pts[t + 1]);
  level.geometry.dispose();
  level.geometry = new THREE.BufferGeometry();
  level.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  level.geometry.computeVertexNormals();
}

// the moving point runs along its polyline; the trail is redrawn at the end
function onFrame(dt) {
  if (!anim) return;
  anim.s = Math.min(1, anim.s + dt / anim.dur);
  const L = anim.len.at(-1), s = anim.s * L;
  let i = 1;
  while (i < anim.len.length - 1 && anim.len[i] < s) i++;
  const t = (s - anim.len[i - 1]) / Math.max(1e-12, anim.len[i] - anim.len[i - 1]);
  here = anim.pts[i - 1].map((v, d) => v + t * (anim.pts[i][d] - v));
  marker.position.set(...here);
  placeLevel();
  if (anim.s >= 1) { anim = null; drawPath(); }
}
const still = matchMedia('(prefers-reduced-motion: reduce)');
function go(pts, dur) {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, d) => v - pts[i - 1][d])));
  anim = { pts, len, s: 0, dur: still.matches ? 1e-3 : dur };
}

function step() {
  if (mode === 'simplex') {
    if (k + 1 >= steps.length) return stop();
    k++;
    go([D(steps[k - 1].x), D(steps[k].x)], 0.9);
  } else {
    if (k + 1 >= B.iters.length) return stop();
    k++;
    go(B.dense.slice(B.iters[k - 1], B.iters[k] + 1).map(p => D(p.x)), 0.6);
  }
  drawPath(); show();
}
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(step, mode === 'simplex' ? 1300 : 900); }   // a pivot: 0.9 s of motion and a pause; a barrier step: 0.6 s and a pause

// the panel: the basis with the values and the reduced costs, or the barrier
function show() {
  save();
  const m = P.A.length, names = Array.from({ length: 3 + m }, (_, j) => varName(j, m));
  const C = cons(P);
  $('cname').textContent = mode === 'simplex' ? t('pivots', 'pivot') : t('iterations', 'iterazioni');
  $('iter').textContent = k;
  $('rule').disabled = mode !== 'simplex';
  if (mode === 'simplex') {
    const s = steps[k], nx = steps[k + 1];
    const cell = (j, v) => `<td class="${s.basis.includes(j) ? 'inb' : ''}${nx && nx.enter === j ? ' enter' : ''}${nx && nx.leave === j ? ' leave' : ''}">${v}</td>`;
    $('table').innerHTML = `<tr><th>${t('variable', 'variabile')}</th>${names.map(n => `<th>${n}</th>`).join('')}</tr>`
      + `<tr><td>${t('value', 'valore')}</td>${names.map((_, j) => cell(j, fmt(s.vals[j]))).join('')}</tr>`
      + `<tr><td>${t('reduced cost', 'costo ridotto')}</td>${names.map((_, j) => cell(j, s.basis.includes(j) ? '·' : fmt(s.r[j]))).join('')}</tr>`;
    const bs = `\\(\\{${s.basis.map(j => names[j].replace(/(\d)/, '_$1')).join(', ')}\\}\\)`;
    setTex($('tcap'), t(`The basis ${bs} (in violet), the values of all the variables and the reduced costs \\(c_j - c_B B^{-1} A_j\\) of those out of the basis; the slack \\(s_i\\) belongs to row \\(i\\). Lilac: the variable that enters next, framed: the one that leaves.`,
      `La base ${bs} (in viola), i valori di tutte le variabili e i costi ridotti \\(c_j - c_B B^{-1} A_j\\) di quelle fuori base; la variabile di scarto \\(s_i\\) appartiene alla riga \\(i\\). In lilla la variabile che entra al passo successivo, riquadrata quella che esce.`));
    const tight = Geo.V.find(v => Math.hypot(...v.x.map((q, d) => q - s.x[d])) < 1e-7);
    const act = tight ? tight.act.map(q => C.names[q]).join(', ') : '';
    let txt = '';
    if (k > 0) {
      const pr = steps[k - 1], q = s.leave < 3 ? m + s.leave : s.leave - 3;
      txt = t(`Pivot ${k}: ${names[s.enter]} entered the basis and the point walked the gold edge from ${vec(pr.x)}, raising c·x from ${fmt(pr.z)} to ${fmt(s.z)}, until ${C.names[q]} became tight (the face outlined in gold), so ${names[s.leave]} left. `,
        `Pivot ${k}: ${names[s.enter]} è entrata in base e il punto ha percorso lo spigolo dorato da ${vec(pr.x)}, alzando c·x da ${fmt(pr.z)} a ${fmt(s.z)}, finché ${C.names[q]} è diventato attivo (la faccia bordata d'oro), quindi ${names[s.leave]} è uscita. `);
    }
    txt += t(`Vertex ${vec(s.x)}, c·x = ${fmt(s.z)}, on ${act}. `, `Vertice ${vec(s.x)}, c·x = ${fmt(s.z)}, su ${act}. `);
    if (s.optimal) txt += t('No reduced cost is positive: the basis is optimal.', 'Nessun costo ridotto è positivo: la base è ottima.');
    else if (s.unbounded) txt += t('The entering column has no positive entry: unbounded.', 'La colonna entrante non ha elementi positivi: problema illimitato.');
    else txt += t(`Next: ${names[nx.enter]} enters (reduced cost ${fmt(s.r[nx.enter])}, ${rule === 'bland' ? 'the first positive one' : 'the largest'}), ${names[nx.leave]} leaves by the ratio test.`,
      `Prossimo passo: entra ${names[nx.enter]} (costo ridotto ${fmt(s.r[nx.enter])}, ${rule === 'bland' ? 'il primo positivo' : 'il più grande'}), esce ${names[nx.leave]} per il test del rapporto.`);
    $('info').textContent = txt;
    const feas = s.y.every(v => v >= -1e-9) && [0, 1, 2].every(j => P.A.reduce((a, row, i) => a + row[j] * s.y[i], 0) >= P.c[j] - 1e-9);
    $('dual').textContent = t(`Dual point of the basis y = ${vec(s.y)} (minus the reduced costs of the slacks): ${feas ? 'feasible, so b·y = c·x and both are optimal.' : 'infeasible until the basis is optimal.'}`,
      `Punto duale della base y = ${vec(s.y)} (l'opposto dei costi ridotti delle variabili di scarto): ${feas ? 'ammissibile, quindi b·y = c·x e sono entrambi ottimi.' : 'non ammissibile finché la base non è ottima.'}`);
    $('pval').textContent = fmt(s.z); $('dval').textContent = fmt(dot(P.b, s.y)); $('gap').textContent = fmt(dot(P.b, s.y) - s.z);
  } else {
    const p = B.dense[B.iters[k]], s = C.h.map((h, q) => h - dot(C.G[q], p.x));
    $('table').innerHTML = `<tr><th>${t('constraint', 'vincolo')}</th><th>${t('slack', 'scarto')}</th><th>${t('y estimate', 'stima di y')}</th></tr>`
      + C.names.map((n, q) => `<tr><td>${n}</td><td>${s[q].toExponential(2)}</td><td>${k === 0 ? '·' : (p.mu / s[q]).toExponential(2)}</td></tr>`).join('');
    setTex($('tcap'), t(`Every constraint with its slack and its multiplier estimate \\(\\mu / s\\) (for \\(x_j \\ge 0\\), the reduced cost); on the central path the products are all \\(\\mu\\), so the gap is \\(${C.G.length}\\mu\\).`,
      `Ogni vincolo con il suo scarto e la stima del suo moltiplicatore \\(\\mu / s\\) (per \\(x_j \\ge 0\\), il costo ridotto); sul cammino centrale i prodotti valgono tutti \\(\\mu\\), quindi il gap è \\(${C.G.length}\\mu\\).`));
    $('info').textContent = k === 0
      ? t('The analytic center: the maximum of the sum of the logarithms of the slacks, where μ is infinite.', 'Il centro analitico: il massimo della somma dei logaritmi degli scarti, dove μ è infinito.')
      : t(`μ = ${p.mu.toExponential(2)}, x = ${vec(p.x.map(v => +v.toFixed(4)))}; each iteration multiplies μ by 0.6 and recenters with Newton's method.`,
        `μ = ${p.mu.toExponential(2)}, x = ${vec(p.x.map(v => +v.toFixed(4)))}; ogni iterazione moltiplica μ per 0.6 e ricentra con il metodo di Newton.`);
    $('dual').textContent = k === 0 ? '' : t(`Dual estimate y = ${vec(p.y.map(v => +v.toFixed(4)))}; it is feasible all along and reaches the optimal dual as μ goes to 0.`,
      `Stima duale y = ${vec(p.y.map(v => +v.toFixed(4)))}; è ammissibile lungo tutto il cammino e raggiunge il duale ottimo quando μ tende a 0.`);
    $('pval').textContent = p.z.toFixed(4);
    $('dval').textContent = k === 0 ? '' : p.dval.toFixed(4);
    $('gap').textContent = k === 0 ? '' : (p.dval - p.z).toExponential(2);
  }
}

// the state in the address: instance, method, rule, seed and the step shown
const H = { inst: 'klee', mode, rule, seed, k: 0 };
new URLSearchParams(location.hash.slice(1)).forEach((v, key) => { if (key in H) H[key] = typeof H[key] === 'number' ? +v : v; });
const save = () => history.replaceState(null, '', '#' + new URLSearchParams({ inst: $('inst').value, mode, rule, seed, k }));
for (const [key, v] of Object.entries(instances)) $('inst').append(new Option(v.label, key));
// the words that depend on the language: title, options, the Play button
const optWords = { simplex: ['Simplex', 'Simplesso'], ipm: ['Interior point (barrier)', 'Punto interno (barriera)'],
  dantzig: ['Dantzig (largest reduced cost)', 'Dantzig (costo ridotto più grande)'], bland: ['Bland (smallest index)', 'Bland (indice più piccolo)'] };
function words() {
  document.title = t('LP in 3D', 'PL in 3D');
  for (const o of $('inst').options) o.textContent = t(instances[o.value].label, instances[o.value].it);
  for (const o of [...$('mode').options, ...$('rule').options]) o.textContent = t(...optWords[o.value]);
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
  $('step').textContent = t('Step', 'Passo');
  $('reset').textContent = t('Reset', 'Ricomincia');
  $('regen').textContent = t('Regenerate', 'Rigenera');
}
words();
onLang(() => { words(); if (P) show(); });
if (instances[H.inst]) $('inst').value = H.inst;
if (['simplex', 'ipm'].includes(H.mode)) mode = $('mode').value = H.mode;
if (['dantzig', 'bland'].includes(H.rule)) rule = $('rule').value = H.rule;
seed = H.seed;
$('inst').onchange = load;
$('regen').onclick = () => { seed = Math.floor(Math.random() * 1e6); load(); };
$('mode').onchange = e => { mode = e.target.value; reset(); };
$('rule').onchange = e => { rule = e.target.value; reset(); };
$('level').onchange = placeLevel;
$('step').onclick = step; $('play').onclick = play; $('reset').onclick = reset;
document.addEventListener('keydown', e => {
  const t = e.target;
  if (t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'range')) return;
  if (e.key === 'ArrowRight') step();
  if (e.key === ' ') { e.preventDefault(); play(); }
});
load();
// the step of the address, reached without animation
for (let i = 0; i < H.k; i++) step();
if (anim) { anim.s = 1; onFrame(0); }
