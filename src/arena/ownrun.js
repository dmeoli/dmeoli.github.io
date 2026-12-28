// The helpers the arena shares around a run on an instance the reader draws:
// the one Web Worker of the model (src/arena/pyworker.js, src/arena/ownrun.py),
// the encoding and decoding of a drawn instance (mygraph-, mymap-, mygrid-) so
// that the address of the page can hold it whole, and the custom instance and
// its lane for main.js. The box "Run it yourself", which ran a solver of
// aima-python live on the instance of the page, and the editor "Draw your own
// instance" have been retired from the scenes (see init below); what remains
// here serves the model panel and a possible return of a drawn instance.

import { t } from '../i18n.js?v=1b271ff';

// ---------------------------------------------------------------- the worker
let W = null, seq = 0;
const waiting = new Map();
// the one worker of the page, shared with the model of main.js
export function worker() {
  if (W) return W;
  W = new Worker('src/arena/pyworker.js?v=1b271ff');
  W.addEventListener('message', e => {
    const m = e.data, w = m && waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    if (m.type === 'error') w.reject(new Error(m.message)); else w.resolve(m);
  });
  W.addEventListener('error', e => { for (const w of waiting.values()) w.reject(new Error(e.message || 'worker')); waiting.clear(); });
  return W;
}
function ask(msg) {
  const id = 'own-' + (++seq);
  return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker().postMessage({ ...msg, id }); });
}
export const instanceOf = name => ask({ type: 'instance', name }).then(m => m.instance);

// ---------------------------------------------------------------- the instances drawn
// bytes <-> base64url
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const bitsOut = (bits, bytes) => { for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) if (bits[i + j]) b |= 1 << j; bytes.push(b); } return bytes; };
const bitIn = (bytes, off, i) => (bytes[off + (i >> 3)] >> (i & 7)) & 1;
export const isCustom = id => /^my(graph|map|grid)-/.test(id || '');
const COLS = k => (k === 3 ? ['R', 'G', 'B'] : ['R', 'G', 'B', 'Y']);
const q = v => Math.max(0, Math.min(255, Math.round((v + 1) * 127.5))), uq = b => +(b / 127.5 - 1).toFixed(3);

// a graph of the reader: {k, xy: [[x, y]], edges: [[i, j]]}, x and y in [-1, 1]
export function encodeGraph(g) {
  const n = g.xy.length, bytes = [g.k, n];
  for (const [x, y] of g.xy) bytes.push(q(x), q(y));
  const adj = new Set(g.edges.map(([a, b]) => Math.min(a, b) * 64 + Math.max(a, b))), bits = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) bits.push(adj.has(i * 64 + j) ? 1 : 0);
  return 'mygraph-' + b64(bitsOut(bits, bytes));
}
// regions of a map of maps.json picked by the reader: {map, k, keys (all, in
// the order of maps.json), pick: [indices], edges: [[i, j]] among the picked}
export function encodeMap(m) {
  const pick = new Set(m.pick), bits = m.keys.map((_, i) => (pick.has(i) ? 1 : 0)), list = [...pick].sort((a, b) => a - b);
  const adj = new Set(m.edges.map(([a, b]) => Math.min(a, b) * 256 + Math.max(a, b))), eb = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) eb.push(adj.has(list[i] * 256 + list[j]) ? 1 : 0);
  return `mymap-${m.map}-` + b64(bitsOut(eb, bitsOut(bits, [m.k])));
}
// a grid of the reader: {width, height, start, goal, walls: Set of cells}
export function encodeGrid(g) {
  const n = g.width * g.height, bits = Array.from({ length: n }, (_, c) => (g.walls.has(c) ? 1 : 0));
  return 'mygrid-' + b64(bitsOut(bits, [g.width, g.height, g.start & 255, g.start >> 8, g.goal & 255, g.goal >> 8]));
}
// the one loader of maps.json, shared by every module of the arena
let MAPSJSON = null;
export const maps = () => (MAPSJSON || (MAPSJSON = fetch('assets/arena/maps.json').then(r => r.json()).then(m => m.maps)));
const decoded = new Map();
// the instance behind an id of the reader, in the form of translate.py (a
// graph is the kind "custom" with its points xy) or of the traces of grid
async function decode(id) {
  const [, kind, rest] = /^my(graph|map|grid)-(.*)$/.exec(id);
  if (kind === 'grid') {
    const B = unb64(rest), W = B[0], H = B[1], start = B[2] | (B[3] << 8), goal = B[4] | (B[5] << 8);
    const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (bitIn(B, 6, y * W + x) ? '@' : '.')).join(''));
    return { id, kind: 'grid', width: W, height: H, start, goal, rows, moves: 8 };
  }
  let names, xy, B, off, n;
  if (kind === 'graph') {
    B = unb64(rest); n = B[1];
    names = Array.from({ length: n }, (_, i) => 'v' + (i + 1));
    xy = Array.from({ length: n }, (_, i) => [uq(B[2 + 2 * i]), uq(B[3 + 2 * i])]);
    off = 2 + 2 * n;
  } else {
    const i = rest.indexOf('-'), map = rest.slice(0, i), M = (await maps())[map];
    if (!M) throw new Error('no map ' + map);
    B = unb64(rest.slice(i + 1));
    const keys = Object.keys(M.regions), pick = keys.map((_, j) => j).filter(j => bitIn(B, 1, j));
    names = pick.map(j => keys[j]); xy = pick.map(j => M.regions[keys[j]].label.map(v => +v.toFixed(3)));
    n = names.length; off = 1 + Math.ceil(keys.length / 8);
  }
  const edges = [];
  let b = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (bitIn(B, off, b++)) edges.push([names[i], names[j]]);
  return { id, kind: 'custom', colours: COLS(B[0]), vertices: names, xy, edges };
}
// decodes an id of the reader once, before main.js asks for it
export async function prepare(id) {
  if (!isCustom(id) || decoded.has(id)) return;
  try { decoded.set(id, await decode(id)); } catch (err) { decoded.set(id, null); }
}
export const custom = id => (isCustom(id) && decoded.get(id)) || null;
// the trace that the lane "You" takes its instance from, for an id of the reader
export const playTrace = id => (custom(id) ? { header: { game: API && API.game, instance: custom(id) }, events: [], result: null } : null);
const instLabel = () => t('your instance (drawn below)', 'la tua istanza (disegnata sotto)');
// the option of the instance of the reader in the select of the instances;
// true if id is one
export function instOption(sel, id) {
  if (!isCustom(id) || !custom(id)) return false;
  let o = [...sel.options].find(x => x.value === id);
  if (!o) { o = document.createElement('option'); o.value = id; sel.append(o); }
  o.textContent = instLabel();
  return true;
}

// ---------------------------------------------------------------- the lanes of a drawn run
let API = null, RUN = null;

// the runs of the reader as lanes of main.js, for the instance id
export const lanes = id => (RUN && RUN.inst === id ? [{ file: 'own:' + RUN.n, tr: RUN.tr }] : []);
// the lane of a run of the reader, once main.js has built it
export function decorate(L) {
  L.own = true;
  L.art.classList.add('own');
  RUN.L = L;
  laneTitle();
}
function laneTitle() {
  const L = RUN && RUN.L;
  if (!L || !L.art.isConnected) return;
  L.art.querySelector('h3').textContent = t('Your run: ', 'La tua esecuzione: ') + L.tr.header.solver.name;
}

// api: { game, inst() the id of the instance, reload() the lanes again,
// lanes() those of main.js, choose(id) an instance }
export function init(api) {
  // "Run it yourself" and "Draw your own instance" are retired from the
  // scenes: the arena shows the recorded runs of SMS++ and of PBeFS (with the
  // aima-python lanes kept only where they add something the two do not), the
  // lane "You", and the model panel, and no longer a box that runs an
  // aima-python solver live or that lets one draw an instance only aima-python
  // could then solve. The exported helpers below (the worker, the encoding and
  // decoding of a drawn instance, custom and lanes) stay, since the model
  // panel and main.js still call them and a drawn instance may return later;
  // no box is built here and no editor is attached.
  API = api;
}
