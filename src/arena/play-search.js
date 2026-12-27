// The search games played in the lane "You" (play.js): the sliding-tile
// puzzles on PuzzleView (search.js), with the picks of the reader and the
// frames of Marks (cells.js) added. A move is checked against the
// rules of the game only (a tile next to the blank), and the end is compared with
// the cost of the solutions that the searches proved optimal.

import * as THREE from 'three';
import { label } from '../stage3d.js?v=3062c84';
import { PuzzleView } from './search.js?v=3062c84';
import { Marks } from './cells.js?v=3062c84';
import { names, pathHint, pathReplay } from './play.js?v=3062c84';

const plural = (k, one, many) => (k === 1 ? one : many);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = v => (Number.isInteger(v) ? String(v) : v.toFixed(2));

// the least cost of a solution that a search proved optimal, and by whom;
// skip(header) leaves out the lanes whose optimality is not that of the cost
export function optimum(ctx, skip = () => false) {
  let best = null;
  for (const L of ctx.results()) {
    const r = L.result;
    if (!r || r.status !== 'optimal' || typeof r.cost !== 'number' || skip(L.header)) continue;
    if (!best || r.cost < best.cost - 1e-3) best = { cost: r.cost, by: [L.name] };
    else if (Math.abs(r.cost - best.cost) < 1e-3 && !best.by.includes(L.name)) best.by.push(L.name);
  }
  return best;
}
// the lanes whose solution path is the walk of the reader (eq: two steps alike)
function samePath(ctx, walk, eq = (a, b) => a === b) {
  const out = [];
  for (const L of ctx.results()) {
    const p = L.result && L.result.path;
    if (Array.isArray(p) && p.length === walk.length && p.every((s, i) => eq(s, walk[i])) && !out.includes(L.name)) out.push(L.name);
  }
  return out;
}
// the sentence of the end: cost n against the optimum, in both languages
function endWords(n, opt, same, unit) {
  const [u1, u2] = unit.map(u => (u ? ' ' + u : ''));
  const tail = same.length ? [` It is the solution that ${names(same, 'and')} found.`, ` È la soluzione trovata da ${names(same, 'e')}.`] : ['', ''];
  if (!opt) return [`No lane holds a solution proved optimal to compare with.${tail[0]}`, `Nessuna corsia ha una soluzione dimostrata ottima con cui confrontarla.${tail[1]}`];
  if (Math.abs(n - opt.cost) < 1e-3) return same.length
    ? [`It is the optimum, along the same path that ${names(same, 'and')} found.`, `È l'ottimo, lungo lo stesso cammino trovato da ${names(same, 'e')}.`]
    : [`It is the optimum, which ${names(opt.by, 'and')} found.`, `È l'ottimo, trovato da ${names(opt.by, 'e')}.`];
  return [`The optimum, which ${names(opt.by, 'and')} found, is ${fmt(opt.cost)}${u1}: ${fmt(n - opt.cost)} more than needed.${tail[0]}`,
    `L'ottimo, trovato da ${names(opt.by, 'e')}, è di ${fmt(opt.cost)}${u2}: ${fmt(n - opt.cost)} in più del necessario.${tail[1]}`];
}
// the marks of a view, made again with the scene on a change of theme or of
// language, and fading in with the frames of the view
function withMarks(view, z) {
  const build = view.build.bind(view), frame = view.frame.bind(view);
  view.marks = new Marks(view.S, z);
  view.build = () => { build(); view.marks = new Marks(view.S, z); if (view.after) view.after(); };
  view.frame = dt => { frame(dt); view.marks.frame(dt); if (view.tick) view.tick(dt); };
}

// ---------------------------------------------------------------- puzzle

const DIRS = { ArrowUp: -2, ArrowDown: 2, ArrowLeft: -1, ArrowRight: 1, w: -2, s: 2, a: -1, d: 1 };
const WAY = { '-1': ['left', 'a sinistra'], 1: ['right', 'a destra'], '-2': ['up', 'in su'], 2: ['down', 'in giù'] };

export class PuzzlePlay {
  constructor(box, inst, ctx) {
    this.inst = inst; this.ctx = ctx; this.side = inst.side;
    this.view = new PuzzleView(box, inst);
    const u = 1.6 / this.side;
    withMarks(this.view, u * 0.34);
    this.view.after = () => { this.tag(); this.show(); };
    this.tag();
    this.moveName = ['slides', 'scorrimenti'];
    this.help = ['A click on a tile next to the blank slides it there; the arrow keys move the blank, sliding the tile that is on that side of it.',
      'Un clic su una tessera accanto al vuoto la fa scorrere nel vuoto; le frecce spostano il vuoto, facendo scorrere la tessera che sta da quel lato.'];
    this.options = [{ id: 'hint', en: 'frame the tiles that can slide', it: 'incornicia le tessere che possono scorrere', on: true }];
  }
  tag() { for (const [k, it] of this.view.tiles) it.m.userData.play = k; }
  reset() {
    this.x = this.inst.board.slice(); this.walk = [this.x.slice()]; this.prevBlank = -1;
    this.err = []; this.over = null; this.n = 0;
    this.view.show(this.x, null);
    this.show();
  }
  rc(c) { return [Math.floor(c / this.side), c % this.side]; }
  // the step from the cell of a tile to the blank: -1 left, 1 right, -2 up, 2 down, or 0
  step(c, b) {
    const [r1, c1] = this.rc(c), [r2, c2] = this.rc(b);
    if (r1 === r2 && Math.abs(c1 - c2) === 1) return c2 - c1;
    if (c1 === c2 && Math.abs(r1 - r2) === 1) return 2 * (r2 - r1);
    return 0;
  }
  movable() { const b = this.x.indexOf(0); return this.x.map((k, c) => (k && this.step(c, b) ? k : 0)).filter(Boolean); }
  manhattan() {
    let s = 0;
    this.x.forEach((k, c) => {
      if (!k) return;
      const [r1, c1] = this.rc(c), [r2, c2] = this.rc(this.inst.goal.indexOf(k));
      s += Math.abs(r1 - r2) + Math.abs(c1 - c2);
    });
    return s;
  }
  counters() {
    const o = optimum(this.ctx);
    return [['Manhattan', 'Manhattan', this.manhattan()], ['optimum', 'ottimo', o ? o.cost : '–']];
  }
  targets() { return [...this.view.tiles.values()].map(it => it.m); }
  actionAt(k) { return { k }; }
  where(a) {
    const it = this.view.tiles.get(a.k);
    return it ? new THREE.Vector3(it.m.position.x, it.m.position.y, it.m.position.z * 2) : new THREE.Vector3();
  }
  act(a) {
    this.err = [];
    if (a.edge) {
      const w = WAY[a.edge];
      this.show();
      return { say: [`The blank cannot move ${w[0]}: it is on the edge of the board.`, `Il vuoto non può spostarsi ${w[1]}: è sul bordo della tavola.`] };
    }
    const { k } = a, c = this.x.indexOf(k), b = this.x.indexOf(0);
    if (!(k >= 1) || c < 0) return null;
    const d = this.step(c, b);
    if (!d) {
      // refused: the tile and the blank in red, the tiles that could slide in the say
      this.err = [{ v: c, kind: 'hot' }, { v: b, kind: 'hot' }];
      const can = this.movable().sort((p, q) => p - q);
      this.show();
      return { mistake: true, say: [`Refused: tile ${k} is not next to the blank (both in red), and only ${names(can, 'or')} can slide.`,
        `Rifiutata: la tessera ${k} non è accanto al vuoto (entrambi in rosso), e possono scorrere solo ${names(can, 'o')}.`] };
    }
    const h0 = this.manhattan();
    this.x[b] = k; this.x[c] = 0;
    const back = this.prevBlank === c;     // the tile goes back where it came from
    this.prevBlank = b;
    this.walk.push(this.x.slice());
    this.over = null;
    this.view.show(this.x, null);
    this.show();
    const n = ++this.n, h = this.manhattan(), w = WAY[d], opt = optimum(this.ctx);
    if (this.x.every((v, i) => v === this.inst.goal[i])) {
      const same = samePath(this.ctx, this.walk, (p, q) => p.length === q.length && p.every((v, i) => v === q[i]));
      const e = endWords(n, opt, same, ['moves', 'mosse']);
      return { moved: true, mistake: back, solved: true, say: [`Solved in ${n} ${plural(n, 'move', 'moves')}. ${e[0]}`, `Risolto in ${n} ${plural(n, 'mossa', 'mosse')}. ${e[1]}`] };
    }
    const dh = h - h0;
    const say = back
      ? [`Tile ${k} slides ${w[0]} and undoes the move before: the board is back where it was.`,
        `La tessera ${k} scorre ${w[1]} e annulla la mossa di prima: la tavola torna com'era.`]
      : [`Tile ${k} slides ${w[0]}: the Manhattan distance ${dh < 0 ? 'drops' : 'rises'} to ${h}.`,
        `La tessera ${k} scorre ${w[1]}: la distanza di Manhattan ${dh < 0 ? 'scende' : 'sale'} a ${h}.`];
    if (opt && n >= opt.cost) { say[0] += ` The optimum is ${opt.cost} moves.`; say[1] += ` L'ottimo è di ${opt.cost} mosse.`; }
    return { moved: true, mistake: back, say };
  }
  hover(a) { this.over = a && a.k ? a : null; this.show(); }
  // undo, hint and replay (play.js)
  snap() { return { x: this.x.slice(), walk: this.walk.map(w => w.slice()), prevBlank: this.prevBlank, n: this.n }; }
  restore(s) {
    this.x = s.x.slice(); this.walk = s.walk.map(w => w.slice()); this.prevBlank = s.prevBlank; this.n = s.n;
    this.err = []; this.over = null;
    this.view.show(this.x, null);
    this.show();
  }
  key0(s) { return s.x.join(','); }
  pkey(p) { return p.join(','); }
  // the tile that slides from x to y, and where
  slide(x, y) {
    const k = x[y.indexOf(0)], w = WAY[this.step(x.indexOf(k), y.indexOf(k))] || ['', ''];
    return { k, w };
  }
  label(s0, s1) { const { k, w } = this.slide(s0.x, s1.x); return [`tile ${k} ${w[0]}`, `tessera ${k} ${w[1]}`]; }
  pname(p, q) { const { k, w } = this.slide(p, q); return [`tile ${k} ${w[0]}`, `tessera ${k} ${w[1]}`]; }
  hint(o) { return pathHint({ ctx: this.ctx, key: s => this.key0(s), pkey: p => this.pkey(p), step: (s, p) => {
    const { k, w } = this.slide(s.x, p);
    this.hl = [{ v: s.x.indexOf(k), kind: 'decide' }, { v: s.x.indexOf(0), kind: 'decide' }];
    this.show();
    return Object.assign([`slide tile ${k} ${w[0]}`, `fai scorrere la tessera ${k} ${w[1]}`], { acts: [{ k }] });
  } }, o); }
  unhint() { if (this.hl) { this.hl = null; this.show(); } }
  replay(states) { return pathReplay({ ctx: this.ctx, key: s => this.key0(s), pkey: p => this.pkey(p), pname: (p, q) => this.pname(p, q) }, states); }
  key(e) {
    const d = DIRS[e.key];
    if (!d) return null;
    // the blank moves by d: the tile on that side slides into it
    const b = this.x.indexOf(0), [r, c] = this.rc(b), s = this.side;
    const to = d === -2 ? (r > 0 ? b - s : -1) : d === 2 ? (r < s - 1 ? b + s : -1) : d === -1 ? (c > 0 ? b - 1 : -1) : (c < s - 1 ? b + 1 : -1);
    return to < 0 ? { edge: d } : { k: this.x[to] };
  }
  // the frames: red the cells of a refusal, gold the tile under the pointer
  // with the blank it would slide to (grey if it cannot), ink the tiles that
  // can slide (the hint)
  show() {
    const focus = [...this.err, ...(this.hl || [])], b = this.x.indexOf(0);
    if (this.opt && this.opt.hint) for (const k of this.movable()) focus.push({ v: this.x.indexOf(k), kind: 'prop' });
    if (this.over) {
      const c = this.x.indexOf(this.over.k), ok = this.step(c, b) !== 0;
      focus.push({ v: c, kind: ok ? 'decide' : 'undo' });
      if (ok) focus.push({ v: b, kind: 'decide' });
    }
    const u = 1.6 / this.side;
    this.view.marks.show(focus, v => { const [x, y] = this.view.cell(v); return [x, y, u * 0.96, u * 0.96]; });
  }
}
