// The keys of a scene (Space plays or trains, the arrows step) are read on the
// whole document, but a key that the focused control uses itself stays with
// it: Space presses a focused button or link, opens a select, ticks a box,
// and the arrows move a slider. sceneKey(e) says whether the scene may take
// the key; a slider leaves Space to the scene, since it does not use it.
const OWN = 'button, a[href], input, select, textarea, summary, [contenteditable], ' +
  '[role=tab], [role=button], [role=radio], [role=checkbox], [role=switch], [role=slider], [role=option], [role=menuitem]';
export function sceneKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
  const t = e.target;
  if (!t || !t.closest) return true;
  if (t.matches('input[type=range]')) return e.key === ' ';
  return !t.closest(OWN);
}
