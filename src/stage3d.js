// A 3D figure for teaching, shared by lp3d.html and svm.html: a three.js scene
// with OrbitControls (z up), a bar with auto-rotate, camera reset and full
// screen, labelled axes, and colours read from the palette of style.css, read
// again (and the figure redrawn by its owner) when the theme changes.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { t, onLang } from './i18n.js?v=cde06e9';

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export function palette() {
  const c = (n, d) => new THREE.Color(css(n) || d);
  return { ink: c('--ink', '#2e2040'), soft: c('--ink-soft', '#5f4b76'), rule: c('--rule', '#d4c9e6'),
    accent: c('--accent', '#7338a8'), accent2: c('--accent-2', '#9363be'), lilac: c('--lilac', '#d4b9eb'),
    gold: c('--gold', '#6c5920'), ground: c('--ground', '#e8e2f3'), red: new THREE.Color('#c0281e') };
}

// a text label that always faces the camera; size is its height in world
// units, but never less than LABEL_PX pixels on the screen (the text inside
// about 11 px), so that the label stays readable when the board is small (a
// phone) or the camera far away
export const LABEL_PX = 15;
const _sz = new THREE.Vector2(), _mv = new THREE.Vector3(), _k = new THREE.Vector3();
function minSize(r, scene, cam) {
  // the height on the screen, as the shader of the sprite computes it
  const m = this.matrixWorld.elements, sy = Math.hypot(m[4], m[5], m[6]);
  if (!sy) return;
  _mv.setFromMatrixPosition(this.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
  const d = cam.isPerspectiveCamera ? -_mv.z : 1;
  if (d <= 0) return;
  const px = sy * cam.projectionMatrix.elements[5] * r.getSize(_sz).y / 2 / d;
  // matrixWorld is computed again from the scale at every render, so the
  // enlargement lasts one frame and the label keeps its size in the world
  if (px > 0 && px < LABEL_PX) this.matrixWorld.scale(_k.set(LABEL_PX / px, LABEL_PX / px, 1));
}
export function label(text, color, size = 0.06) {
  const fs = 56, cv = document.createElement('canvas'), g = cv.getContext('2d');
  const font = `500 ${fs}px "IBM Plex Mono", monospace`;
  g.font = font;
  cv.width = Math.ceil(g.measureText(text).width) + 12; cv.height = Math.ceil(fs * 1.3);
  g.font = font; g.fillStyle = '#' + color.getHexString(); g.textBaseline = 'middle';
  g.fillText(text, 6, cv.height / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(size * cv.width / cv.height, size, 1);
  s.renderOrder = 10;
  s.onBeforeRender = minSize;
  return s;
}

// a thick segment (lines in WebGL are one pixel wide, too thin for a projector)
const Y = new THREE.Vector3(0, 1, 0);
export function rod(a, b, r, material) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(L, 1e-6), 10, 1), material);
  m.position.copy(A).addScaledVector(d, 0.5);
  if (L > 1e-9) m.quaternion.setFromUnitVectors(Y, d.normalize());
  return m;
}
export function ball(p, r, material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), material);
  m.position.set(...p);
  return m;
}

export function clear(group) {
  group.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) {
      if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
      if (typeof m.dispose === 'function') m.dispose();
    }
  });
  group.clear();
}

// the direction from which a board is looked at: on a touch screen nearly
// from above (12 degrees from the vertical), so that its cells are as large
// as the screen allows
export const lookAt = dir => (matchMedia('(pointer: coarse)').matches ? [0, -0.21, 0.98] : dir);

// box: an empty element; opts: { camera, target, aspect (height / width),
// onTheme (redraws the figure), onFrame (dt, called before every render) }
// in a lane of an arena, a browser that cannot draw in 3D gets a note in
// place of the board and a renderer that draws nothing, so that the timeline,
// the counters and the events of the lane still work
function noGL() {
  const el = document.createElement('p');
  el.className = 'nogl';
  el.innerHTML = '<span data-l="en">This browser cannot draw in 3D (WebGL), so the board is not shown; the timeline, the counters and the lines of the events still follow the run.</span>' +
    '<span data-l="it" lang="it">Questo browser non può disegnare in 3D (WebGL), quindi la tavola non è mostrata; la linea del tempo, i contatori e le righe degli eventi seguono comunque l\u2019esecuzione.</span>';
  const no = () => {};
  return { domElement: el, stub: true, setPixelRatio: no, setSize: no, render: no, dispose: no, forceContextLoss: no };
}

export function stage3d(box, opts = {}) {
  box.classList.add('stage3d');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) {
    if (!box.closest('.lane')) throw e;
    renderer = noGL();
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const bar = document.createElement('div');
  bar.className = 'bar3d';
  bar.innerHTML = '<label><input type="checkbox"> <span></span></label><button type="button"></button><button type="button"></button>';
  box.replaceChildren(renderer.domElement, bar);
  bar.hidden = !!renderer.stub;
  const [spin, resetB, fullB] = [bar.querySelector('input'), ...bar.querySelectorAll('button')];
  const words = () => {
    bar.querySelector('span').textContent = t('rotate', 'ruota');
    resetB.textContent = t('Reset view', 'Ripristina vista');
    fullB.textContent = document.fullscreenElement === box ? t('Exit full screen', 'Esci da schermo intero') : t('Full screen', 'Schermo intero');
  };
  words();

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.5;
  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(2, -1, 3);
  scene.add(sun);
  const content = new THREE.Group(), axesG = new THREE.Group();
  scene.add(content, axesG);

  const S = { renderer, scene, camera, controls, content, colors: palette(), axes: null };
  S.aim = (pos, target) => {
    camera.position.set(...pos); controls.target.set(...target); controls.update(); controls.saveState();
  };
  S.aim(opts.camera || [2.4, -2.2, 1.8], opts.target || [0.5, 0.5, 0.4]);

  // axes from an origin, with an arrow head and a name at the end of each (a
  // name may be a function, called at every drawing, for a name in words)
  S.setAxes = ax => { S.axes = ax; drawAxes(); };
  function drawAxes() {
    clear(axesG);
    if (!S.axes) return;
    const { origin, ends, names, size = 0.07 } = S.axes, col = S.colors.soft;
    const mat = new THREE.MeshBasicMaterial({ color: col });
    ends.forEach((e, i) => {
      axesG.add(rod(origin, e, 0.004, mat));
      const d = new THREE.Vector3(...e).sub(new THREE.Vector3(...origin)).normalize();
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.06, 12), mat);
      head.position.set(...e); head.quaternion.setFromUnitVectors(Y, d);
      axesG.add(head);
      const l = label(typeof names[i] === 'function' ? names[i]() : names[i], col, size);
      l.position.set(...e).addScaledVector(d, 0.09);
      axesG.add(l);
    });
  }

  // S.fit({ dir, margin }): the camera looks at the content from the
  // direction dir (from the target to the camera; the one of the view
  // aimed at by default), as near as the content allows, and the canvas is
  // as tall as the content drawn: the board fills the width of its box,
  // without empty bands above or below it (again at every change of width)
  let fitW = 0;
  // (at the next frame, when the view has placed its pieces, which a
  // constructor builds at their full height)
  S.fit = (o = {}) => { S.fitOpts = o; fitW = 0; requestAnimationFrame(() => { fitW = 0; resize(); }); };
  const _b = new THREE.Box3(), _b2 = new THREE.Box3(), _v = new THREE.Vector3();
  function fitView(w) {
    const o = S.fitOpts, m = o.margin || 0.94;
    // (the parts drawn now: a hidden queen or frame does not count)
    _b.makeEmpty(); content.updateMatrixWorld(true);
    content.traverseVisible(ob => {
      if (!ob.geometry) return;
      if (!ob.geometry.boundingBox) ob.geometry.computeBoundingBox();
      _b2.copy(ob.geometry.boundingBox).applyMatrix4(ob.matrixWorld); _b.union(_b2);
    });
    if (_b.isEmpty()) return false;
    const pts = [];
    for (let k = 0; k < 8; k++) pts.push(new THREE.Vector3(k & 1 ? _b.max.x : _b.min.x, k & 2 ? _b.max.y : _b.min.y, k & 4 ? _b.max.z : _b.min.z));
    const dir = (o.dir ? new THREE.Vector3(...o.dir) : camera.position.clone().sub(controls.target)).normalize(),
          f = dir.clone().negate(), r = f.clone().cross(camera.up).normalize(), u = r.clone().cross(f),
          tn = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const c = _b.getCenter(new THREE.Vector3());
    // the half extents, across and up, of the content seen from c + d dir,
    // and the offset of its middle
    const span = d => {
      const cam = c.clone().addScaledVector(dir, d);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        _v.copy(p).sub(cam);
        const z = _v.dot(f), sx = _v.dot(r) / z, sy = _v.dot(u) / z;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { X: (x1 - x0) / 2, Y: (y1 - y0) / 2, mx: (x0 + x1) / 2, my: (y0 + y1) / 2 };
    };
    const size = _b.getSize(new THREE.Vector3()).length();
    let d = 2 * size, A = 1;
    for (let it = 0; it < 4; it++) {
      // the nearest distance at which the content fits, for the shape A of the
      // canvas that it asks for (between 1 / 1.2 and 2, width over height)
      let lo = size * 0.05, hi = size * 20;
      for (let k = 0; k < 40; k++) {
        const md = (lo + hi) / 2, q = span(md);
        A = Math.min(2, Math.max(1 / 1.2, q.X / q.Y));
        if (Math.max(q.X / (tn * A), q.Y / tn) > m) lo = md; else hi = md;
      }
      d = hi;
      const q = span(d);
      // and the middle of the content in the middle of the canvas
      c.addScaledVector(r, q.mx * d).addScaledVector(u, q.my * d);
    }
    const h = Math.round(w / A);
    renderer.setSize(w, h, false);
    if (!renderer.stub) renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    S.aim(c.clone().addScaledVector(dir, d).toArray(), c.toArray());
    return true;
  }

  const resize = () => {
    const full = document.fullscreenElement === box || document.webkitFullscreenElement === box;
    const w = box.clientWidth || 480;
    if (full) fitW = 0;
    if (S.fitOpts && !full) {
      if (w === fitW) return;
      if (fitView(w)) { fitW = w; return; }
    }
    const h = full ? Math.max(200, window.innerHeight - bar.offsetHeight - 24) : Math.round(w * (opts.aspect || 0.9));
    renderer.setSize(w, h, false);
    if (!renderer.stub) renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(box);
  resize();

  spin.onchange = () => { controls.autoRotate = spin.checked; };
  resetB.onclick = () => { spin.checked = false; controls.autoRotate = false; controls.reset(); };
  const req = box.requestFullscreen || box.webkitRequestFullscreen;
  if (!req) fullB.hidden = true;
  fullB.onclick = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else req.call(box);
  };
  const onFull = () => { words(); resize(); };
  document.addEventListener('fullscreenchange', onFull);
  document.addEventListener('webkitfullscreenchange', onFull);

  // the theme: the system one, or the one chosen on the site (data-theme)
  const theme = () => { S.colors = palette(); drawAxes(); if (opts.onTheme) opts.onTheme(); };
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  // the language: the words of the bar and the names of the axes
  onLang(() => { words(); drawAxes(); });
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // render only while on screen
  let visible = true, last = performance.now();
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(box);
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (visible) { if (opts.onFrame) opts.onFrame(dt); controls.update(); renderer.render(scene, camera); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return S;
}
