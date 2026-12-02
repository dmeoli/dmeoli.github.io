// The 4x3 grid world (Russell and Norvig, chapter 17). Value iteration fills in
// the expected utility of each cell by Bellman updates and the greedy actions are
// the optimal policy. The transition model, the updates and the policy come from
// aima-javascript's mdp.js (GridMDP, valueIteration's Bellman step, bestPolicy);
// the sliders rebuild the MDP so the policy changes live with the living reward
// and the discount.

import { t, onLang } from './i18n.js';
import { GridMDP, bestPolicy } from './aima-js/mdp.js';

const $ = id => document.getElementById(id);
const TERM = [[3, 2], [3, 1]];                  // +1 and -1 exits
const clamp01 = x => Math.max(0, Math.min(1, x));

let mdp, U, sweeps, lastDelta, converged, timer = null;

function buildMDP(reward, gamma) {
  const grid = [[reward, reward, reward, +1], [reward, null, reward, -1], [reward, reward, reward, reward]];
  return new GridMDP(grid, TERM, [0, 0], gamma);
}
function params() { return { reward: +$('reward').value, gamma: +$('gamma').value }; }

function makeMDP() {
  const { reward, gamma } = params();
  mdp = buildMDP(reward, gamma);
  U = new Map([...mdp.states].map(s => [s, 0]));
  sweeps = 0; lastDelta = null; converged = false;
}

// one Bellman sweep (the update of aima's valueIteration)
function sweep() {
  const nU = new Map(); let delta = 0;
  for (const s of mdp.states) {
    let best = -Infinity;
    for (const a of mdp.actions(s)) {
      let sum = 0; for (const [p, s1] of mdp.T(s, a)) sum += p * U.get(s1);
      if (sum > best) best = sum;
    }
    const v = mdp.R(s) + mdp.gamma * best;
    nU.set(s, v); delta = Math.max(delta, Math.abs(v - U.get(s)));
  }
  U = nU; sweeps++; lastDelta = delta; if (delta < 1e-4) converged = true;
}
function solveFull() { makeMDP(); let n = 0; while (!converged && n++ < 400) sweep(); }

// ------------------------------------------------------------------ drawing
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const PAD = 7, CS = 96, GAP = 6;
const sx = x => PAD + x * (CS + GAP);
const sy = y => PAD + (mdp.rows - 1 - y) * (CS + GAP);
function colour(v) {
  if (v >= 0) return `color-mix(in srgb, #3f7d4e ${Math.round(clamp01(v) * 70)}%, var(--ground))`;
  return `color-mix(in srgb, #b03a54 ${Math.round(clamp01(-v) * 70)}%, var(--ground))`;
}
const ARROW = { '>': '→', '^': '↑', '<': '←', 'v': '↓', '.': '' };

function render() {
  const svg = $('grid'); svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${PAD * 2 + mdp.cols * (CS + GAP) - GAP} ${PAD * 2 + mdp.rows * (CS + GAP) - GAP}`);
  const arrows = converged ? mdp.toArrows(bestPolicy(mdp, U)) : null;   // top row first
  for (let x = 0; x < mdp.cols; x++) for (let y = 0; y < mdp.rows; y++) {
    const s = `${x},${y}`, X = sx(x), Y = sy(y);
    if (!mdp.states.has(s)) { el('rect', { x: X, y: Y, width: CS, height: CS, rx: 8, class: 'mc block' }, svg); continue; }
    const term = mdp.terminals.has(s), v = term ? mdp.R(s) : U.get(s);
    el('rect', { x: X, y: Y, width: CS, height: CS, rx: 8, class: 'mc' + (term ? ' term' : ''), style: `fill:${colour(v)}` }, svg);
    el('text', { x: X + CS / 2, y: Y + CS / 2 - (term ? 3 : 6), class: 'mv', style: 'fill:var(--ink)' }, svg).textContent =
      term ? (v > 0 ? '+1' : '−1') : v.toFixed(2);
    if (!term && arrows) {
      const ch = ARROW[arrows[mdp.rows - 1 - y][x]] || '';
      const a = el('text', { x: X + CS / 2, y: Y + CS - 16, class: 'ar show', style: 'font:600 24px \'IBM Plex Mono\',monospace;text-anchor:middle;fill:var(--accent)' }, svg);
      a.textContent = ch;
    }
  }
  $('sweep').textContent = sweeps;
  $('delta').textContent = lastDelta == null ? '—' : lastDelta.toExponential(1);
  $('rv').textContent = (+$('reward').value).toFixed(2);
  $('gv').textContent = (+$('gamma').value).toFixed(2);
  $('event').textContent = converged
    ? t(`Converged in ${sweeps} sweeps; the arrows are the optimal policy.`, `Convergenza in ${sweeps} passate; le frecce sono la politica ottima.`)
    : sweeps === 0 ? t('Press Step or Play to run value iteration, or drag a slider to jump to the answer.', 'Premi Passo o Avvia per la value iteration, o trascina uno slider per saltare alla risposta.')
    : t(`Sweep ${sweeps}; still changing by ${lastDelta.toExponential(1)}.`, `Passata ${sweeps}; varia ancora di ${lastDelta.toExponential(1)}.`);
  updateHint();
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$('info').parentElement]).catch(() => {});
}

// the classic reading of the policy, from the agent's starting cell
function updateHint() {
  const { reward } = params();
  const en = reward <= -0.5
    ? 'The step cost is steep, so the agent takes the short, risky route and may even dive into the −1 to stop paying it.'
    : reward <= -0.02
      ? 'A small step cost: the agent heads for the −1-corner the long way round, avoiding the −1.'
      : reward < 0.0
        ? 'The step cost is tiny: the agent takes the safest path, however long.'
        : 'With no cost to living, the agent is in no hurry and avoids every risk, even wandering.';
  const it = reward <= -0.5
    ? 'Il costo di passo è ripido, quindi l’agente prende la via corta e rischiosa e può perfino tuffarsi nella −1 per smettere di pagarlo.'
    : reward <= -0.02
      ? 'Un piccolo costo di passo: l’agente punta all’uscita +1 facendo il giro largo, evitando la −1.'
      : reward < 0.0
        ? 'Il costo di passo è minimo: l’agente prende il cammino più sicuro, per quanto lungo.'
        : 'Senza costo di vita, l’agente non ha fretta ed evita ogni rischio, anche gironzolando.';
  $('hint').textContent = t(en, it);
}

function step() { if (converged) return; sweep(); render(); }
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); if (converged) { makeMDP(); render(); } $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { sweep(); render(); if (converged) stop(); }, 450); }
function reset() { stop(); makeMDP(); render(); $('info').textContent = t('Each cell shows its utility; sweep by sweep they settle, then the greedy actions are the policy.', 'Ogni cella mostra la sua utilità; passata dopo passata si assestano, poi le azioni greedy sono la politica.'); }

function words() {
  document.title = t('Markov decision process', 'Processo decisionale di Markov');
  $('step').textContent = t('Step', 'Passo'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
}

$('step').onclick = step;
$('play').onclick = play;
$('reset').onclick = reset;
// dragging a slider jumps straight to the converged policy
for (const id of ['reward', 'gamma']) $(id).oninput = () => { stop(); solveFull(); render(); };
onLang(() => { words(); render(); });

words();
makeMDP();
render();
