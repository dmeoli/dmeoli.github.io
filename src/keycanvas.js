// A canvas that is picked with the pointer can be used from the keyboard too:
// it enters the order of Tab, says what its keys do (in the language of the
// page), and its handler gets the keys before the shortcuts of the scene.
// key(e) returns true when it used the key.

import { t, onLang } from './i18n.js?v=05e69a0';

export function keyCanvas(cv, en, it, key) {
  cv.tabIndex = 0;
  const name = () => cv.setAttribute('aria-label', t(en, it));
  name(); onLang(name);
  cv.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (key(e)) { e.preventDefault(); e.stopPropagation(); }
  });
}

// the step of an arrow key: [dx, dy], or null
export const arrow = e => ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[e.key] || null;
