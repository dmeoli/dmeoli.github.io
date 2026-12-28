// The lanes of the search games of the arena (the sliding-tile puzzles and
// grid pathfinding), whose traces come from PBeFS through
// tools/pbefs_to_games.py: the replay of the events into the state of the
// board, and the board in 3D (the tiles sliding to the state being
// expanded, or the cells of the grid rising as they are expanded, coloured
// by worker), with the strip of the frontier under it. Nothing is solved
// here: the boards change only as the traces say.

import * as THREE from 'three';
import { stage3d, clear } from '../stage3d.js?v=806bc95';
import { t } from '../i18n.js?v=806bc95';

// one colour per worker of a parallel search
export const WORKERS = ['#7338a8', '#2f8f83', '#c47a1c', '#3f6fb5', '#b2456e', '#5f8a2d', '#8a6d3b', '#4b4b9a'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// the state of a search lane after the first k events
export class SearchReplay {
  constructor(trace) {
    this.tr = trace;
    const ev = trace.events;
    this.nsearch = ev.findIndex(e => e.type === 'path');
    if (this.nsearch < 0) this.nsearch = ev.length;
    // the range of f over the trace, for the strip of the frontier
    let lo = Infinity, hi = -Infinity;
    for (const e of ev) {
      for (const [f] of e.frontier || []) { lo = Math.min(lo, f); hi = Math.max(hi, f); }
      for (const v of [e.f, e.type === 'threshold' ? e.g : undefined]) if (typeof v === 'number') { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    }
    this.frange = lo <= hi ? [lo, hi] : [0, 1];
    this.work = ev.length ? (ev[this.nsearch - 1] || ev[0]).n.expanded : 0;
    this.snaps = [];
    this.reset();
  }
  reset() {
    this.pos = 0; this.n = {}; this.last = null; this.x = null; this.set = new Map();
    this.frontier = null; this.threshold = null; this.incumbent = null; this.w = null;
    this.by = new Map(); this.prevExp = 0; this.flows = null; this.pathI = -1;
  }
  apply(e) {
    this.last = e;
    if (e.type === 'expand') {
      const d = (e.n.expanded || 0) - this.prevExp;
      this.prevExp = e.n.expanded || 0;
      this.by.set(e.w, (this.by.get(e.w) || 0) + d);
      this.w = e.w;
      this.frontier = e.frontier || this.frontier;
      this.flows = e.flows || null;
    } else this.flows = null;
    if (e.type === 'threshold') this.threshold = e.g;
    if (e.type === 'solution') this.incumbent = e.cost;
    if (e.type === 'path') this.pathI = e.i;
    if (e.n) this.n = e.n;
    if (e.x) this.x = e.x;
    if (e.set) for (const [a, b] of Object.entries(e.set)) this.set.set(a, b);
  }
  snapshot() {
    return { pos: this.pos, n: this.n, last: this.last, x: this.x, set: new Map(this.set), frontier: this.frontier,
      threshold: this.threshold, incumbent: this.incumbent, w: this.w, by: new Map(this.by), prevExp: this.prevExp,
      flows: this.flows, pathI: this.pathI };
  }
  seek(k) {
    const ev = this.tr.events;
    k = Math.max(0, Math.min(k, ev.length));
    if (k < this.pos) {
      const s = this.snaps.filter(s => s.pos <= k).pop();
      if (s) Object.assign(this, { ...s, set: new Map(s.set), by: new Map(s.by) });
      else this.reset();
    }
    while (this.pos < k) {
      this.apply(ev[this.pos++]);
      if (this.pos % 128 === 0 && !this.snaps.some(s => s.pos === this.pos)) this.snaps.push(this.snapshot());
    }
    return this;
  }
  // the index of the first event past w expansions
  atWork(w) {
    const ev = this.tr.events;
    let lo = 0, hi = this.nsearch;
    while (lo < hi) { const m = (lo + hi) >> 1; if ((ev[m].n.expanded || 0) <= w) lo = m + 1; else hi = m; }
    return lo;
  }
}

// a texture with the number of a tile
function face(text, fg, bg) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
  g.fillStyle = fg; g.font = '500 70px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// the board of a sliding-tile puzzle: the tiles slide to the cells of the
// state of the event, a tile in its goal cell is dark, the frame takes the
// colour of the worker that expanded the state
export class PuzzleView {
  constructor(box, inst) {
    this.inst = inst; this.side = inst.side;
    this.S = stage3d(box, { camera: [0, -2.15, 2.45], target: [0, 0.05, 0], aspect: 0.72,
      onTheme: () => this.build(), onFrame: dt => this.frame(dt) });
    this.S.controls.enableDamping = !reduced();
    this.build();
  }
  cell(c) {
    const s = this.side, u = 1.6 / s;
    return [(c % s - (s - 1) / 2) * u, ((s - 1) / 2 - Math.floor(c / s)) * u];
  }
  build() {
    const { S, side } = this, P = S.colors, u = 1.6 / side;
    clear(S.content);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.6 + 0.12, 1.6 + 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: P.rule, roughness: 0.9 }));
    plate.position.z = -0.03;
    S.content.add(plate);
    this.frameMat = new THREE.MeshStandardMaterial({ color: P.soft, roughness: 0.7 });
    const fw = 0.05, L = 1.6 + 0.12 + fw * 2;
    for (const [x, y, w, h] of [[0, L / 2 - fw / 2, L, fw], [0, -L / 2 + fw / 2, L, fw], [L / 2 - fw / 2, 0, fw, L], [-L / 2 + fw / 2, 0, fw, L]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), this.frameMat);
      m.position.set(x, y, 0.0);
      S.content.add(m);
    }
    this.tiles = new Map();
    const geo = new THREE.BoxGeometry(u * 0.92, u * 0.92, u * 0.32);
    const ink = '#' + P.ink.getHexString(), paper = '#' + P.lilac.getHexString();
    const home = '#' + P.accent.getHexString(), white = '#ffffff';
    for (let k = 1; k < side * side; k++) {
      const side_ = new THREE.MeshStandardMaterial({ color: P.lilac, roughness: 0.6 });
      const top = [face(String(k), ink, paper), face(String(k), white, home)];
      const topMat = new THREE.MeshStandardMaterial({ map: top[0], roughness: 0.6 });
      const m = new THREE.Mesh(geo, [side_, side_, side_, side_, topMat, side_]);
      m.position.z = u * 0.16;
      S.content.add(m);
      // the term of the heuristic of this tile, on a badge at its corner
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
      badge.scale.set(u * 0.36, u * 0.36, 1); badge.renderOrder = 10; badge.visible = false;
      S.content.add(badge);
      this.tiles.set(k, { m, side: side_, topMat, top, at: null, to: null, home: false, badge, bv: null });
    }
    this.badges = new Map();
    if (this.lastShow) this.show(...this.lastShow);
    else this.show(this.inst.board, null);
  }
  // x: the tiles by cell; w: the worker, or null
  show(x, w) {
    this.lastShow = [x, w];
    if (!x) return;
    const P = this.S.colors, still = reduced();
    x.forEach((k, c) => {
      if (!k) return;
      const it = this.tiles.get(k), [px, py] = this.cell(c);
      it.to = [px, py];
      if (!it.at || still) it.at = [px, py];
      const home = k === this.inst.goal[c];
      if (home !== it.home) {
        it.home = home;
        it.topMat.map = it.top[home ? 1 : 0]; it.topMat.needsUpdate = true;
        it.side.color.copy(home ? P.accent2 : P.lilac);
      }
    });
    this.frameMat.color.set(w === null || w === undefined ? '#' + P.soft.getHexString() : WORKERS[w % WORKERS.length]);
    this.terms();
    this.place();
  }
  // the option "show h / g / f": mode 'manhattan' or 'misplaced', or null
  setHeur(mode) { this.hmode = mode; this.terms(); this.place(); }
  terms() {
    const x = this.lastShow && this.lastShow[0];
    if (!x || !this.tiles) return;
    const v = this.hmode ? tileTerms(x, this.inst.goal, this.side, this.hmode === 'misplaced') : null;
    x.forEach((k, c) => {
      if (!k) return;
      const it = this.tiles.get(k);
      it.badge.visible = !!v;
      if (v && it.bv !== v[c]) { it.bv = v[c]; it.badge.material.map = this.badgeTex(v[c]); it.badge.material.needsUpdate = true; }
    });
  }
  // a round badge with a number, in the colors of the theme
  badgeTex(n) {
    if (this.badges.has(n)) return this.badges.get(n);
    const P = this.S.colors, cv = document.createElement('canvas'); cv.width = cv.height = 96;
    const g = cv.getContext('2d');
    g.beginPath(); g.arc(48, 48, 42, 0, 2 * Math.PI);
    g.fillStyle = n ? '#' + P.ink.getHexString() : '#' + P.ground.getHexString(); g.fill();
    g.lineWidth = 5; g.strokeStyle = '#' + P.accent2.getHexString(); g.stroke();
    g.fillStyle = n ? '#' + P.ground.getHexString() : '#' + P.soft.getHexString();
    g.font = '600 54px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), 48, 52);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    this.badges.set(n, tex);
    return tex;
  }
  place() {
    const u = 1.6 / this.side;
    for (const it of this.tiles.values()) if (it.at) {
      it.m.position.set(it.at[0], it.at[1], it.m.position.z);
      it.badge.position.set(it.at[0] + u * 0.3, it.at[1] + u * 0.3, u * 0.5);
    }
  }
  frame(dt) {
    let moving = false;
    for (const it of this.tiles.values()) {
      if (!it.at || !it.to) continue;
      const dx = it.to[0] - it.at[0], dy = it.to[1] - it.at[1];
      if (Math.abs(dx) + Math.abs(dy) > 1e-4) {
        const a = Math.min(1, dt * 6);
        it.at = [it.at[0] + dx * a, it.at[1] + dy * a]; moving = true;
      }
    }
    if (moving) this.place();
  }
}

// the heuristic of a lane as its trace header names it, and whether the
// lane searches with none (h = 0: breadth-first, uniform cost, GraphPlan)
export function heurOf(tr) {
  const c = tr.header.solver.config || {};
  return { name: c.heuristic || '', alg: c.algorithm || '', zero: !c.heuristic };
}
// the per-tile terms of the heuristic of a sliding puzzle: the Manhattan
// distance of each tile to its goal cell (h2 of PBeFS), or 1 for each cell
// whose content differs from the goal, the blank included (the misplaced
// tiles of aima-python, EightPuzzle.h)
export function tileTerms(x, goal, side, misplaced) {
  const pos = new Map(goal.map((t, i) => [t, i]));
  return x.map((t, i) => {
    if (misplaced) return t !== goal[i] ? 1 : 0;
    if (!t) return 0;
    const j = pos.get(t);
    return Math.abs(Math.floor(i / side) - Math.floor(j / side)) + Math.abs(i % side - j % side);
  });
}

// the strip of the frontier: the states in OPEN by f, darker where more; the
// f of the state expanded marked, and for IDA* the threshold
export function drawStrip(cv, rep) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth || 300, H = 34;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext('2d'), css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const [lo, hi] = rep.frange, span = Math.max(1, hi - lo), X = f => 4 + (W - 8) * (f - lo) / span;
  g.fillStyle = css('--rule') || '#d4c9e6'; g.fillRect(4, 10, W - 8, 12);
  const fr = rep.frontier || [], mx = Math.max(1, ...fr.map(([, c]) => c));
  const bw = Math.max(2, (W - 8) / (span + 1));
  for (const [f, c] of fr) {
    g.globalAlpha = 0.15 + 0.85 * Math.log1p(c) / Math.log1p(mx);
    g.fillStyle = css('--accent') || '#7338a8';
    g.fillRect(X(f) - bw / 2, 10, bw, 12);
  }
  g.globalAlpha = 1;
  // the label of a mark on its right, or on its left (left), kept inside the strip
  const mark = (f, col, lab, left) => {
    if (typeof f !== 'number') return;
    g.fillStyle = col; g.fillRect(X(f) - 1, 4, 2, 24);
    g.font = '10px "IBM Plex Mono", monospace'; g.textBaseline = 'top';
    const w = g.measureText(lab).width;
    g.fillText(lab, Math.max(0, Math.min(W - w, left ? X(f) - 6 - w : X(f) + 5)), 23);
  };
  const e = rep.last;
  if (rep.threshold !== null) mark(rep.threshold, css('--gold') || '#6c5920', t('threshold ', 'soglia ') + rep.threshold, true);
  if (e && e.type === 'expand') mark(e.f, css('--ink') || '#2e2040', 'f ' + e.f);
  g.fillStyle = css('--ink-soft') || '#5f4b76'; g.font = '10px "IBM Plex Mono", monospace'; g.textBaseline = 'top';
  g.fillText(String(lo), 4, 0); const s = String(hi); g.fillText(s, W - 4 - g.measureText(s).width, 0);
}
