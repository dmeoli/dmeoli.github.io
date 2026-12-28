// A 2D canvas drawn at the resolution of the screen. In the mode 'reflow' the
// canvas is laid out in CSS pixels: its width reads as the width of its box
// (the column, at most the width written in the page) and its height as the
// height written (or, with ratio, the same proportion of the width), so that
// a label of 11px stays 11 CSS px on a phone (with grow, the box may be
// wider than the width written); in the mode 'sharp' the drawing
// keeps the coordinates written in the page and is only scaled to the box.
// In both the bitmap is the box times devicePixelRatio and the context is
// scaled to match, so nothing is stretched; redraw() is called (once a frame)
// whenever the bitmap changes, which clears it. The drawing code reads and
// sets cv.width and cv.height as before.
const PW = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
const PH = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height');
const pending = new Set();
const later = fn => {
  if (!pending.size) requestAnimationFrame(() => { const fs = [...pending]; pending.clear(); fs.forEach(f => f()); });
  pending.add(fn);
};

export function hidpi(cv, redraw, { mode = 'reflow', ratio = false, grow = false } = {}) {
  if (!cv || cv.dataset.hidpi) return;
  cv.dataset.hidpi = mode;
  let w0 = PW.get.call(cv), h0 = PH.get.call(cv), lw = w0, lh = h0;
  const cap = () => { cv.style.maxWidth = grow ? '' : w0 + 'px'; };
  cv.style.width = '100%'; cap();
  function fit(force) {
    const d = window.devicePixelRatio || 1, bw = cv.getBoundingClientRect().width || cv.parentNode.clientWidth || w0;
    const cw = Math.max(1, grow ? bw : Math.min(w0, bw));
    let bx, by, s;
    if (mode === 'sharp') {
      lw = w0; lh = h0; s = cw * d / w0;
      bx = Math.round(w0 * s); by = Math.round(h0 * s);
      cv.style.height = Math.round(h0 * cw / w0) + 'px';
    } else {
      lw = Math.round(cw); lh = ratio ? Math.round(h0 * lw / w0) : h0; s = d;
      bx = Math.round(lw * d); by = Math.round(lh * d);
      cv.style.height = lh + 'px';
    }
    const changed = force || PW.get.call(cv) !== bx || PH.get.call(cv) !== by;
    if (changed) { PW.set.call(cv, bx); PH.set.call(cv, by); }
    cv.getContext('2d').setTransform(s, 0, 0, s, 0, 0);
    return changed;
  }
  Object.defineProperty(cv, 'width', { configurable: true, get: () => lw,
    set: v => { w0 = +v; cap(); fit(true); } });
  Object.defineProperty(cv, 'height', { configurable: true, get: () => lh,
    set: v => { h0 = +v; fit(true); } });
  if (fit()) later(redraw);
  new ResizeObserver(() => { if (fit()) later(redraw); }).observe(cv);
}
