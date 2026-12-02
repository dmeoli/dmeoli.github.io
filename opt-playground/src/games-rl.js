// Q-learning on the 4x3 grid world (Russell and Norvig, chapter 22). The agent
// does not know the transition model; it learns a value Q(s,a) from experience,
// one episode at a time. The learning is aima-javascript's QLearningAgent over
// runSingleTrial; the optimal policy shown for reference is value iteration on
// the model (mdp.js), so one can watch the learned arrows settle onto it.

import { t, onLang } from './i18n.js';
import { GridMDP as RLGrid, QLearningAgent, runSingleTrial } from './aima-js/reinforcement_learning.js';
import { GridMDP as VIGrid, valueIteration, bestPolicy } from './aima-js/mdp.js';

const $ = id => document.getElementById(id);
const clamp01 = x => Math.max(0, Math.min(1, x));
const GRID = [[-0.04, -0.04, -0.04, +1], [-0.04, null, -0.04, -1], [-0.04, -0.04, -0.04, -0.04]];
const TERM = [[3, 2], [3, 1]];
const BATCH = 20;

// the reference optimal policy, from value iteration on the model
const viMdp = new VIGrid(GRID, TERM, [0, 0], 1);
const OPT = viMdp.toArrows(bestPolicy(viMdp, valueIteration(viMdp, 1e-4)));   // top row first

let rlMdp, agent, episodes, timer = null;

function reset() {
  stop();
  rlMdp = new RLGrid(GRID, TERM, [0, 0], 1);
  agent = new QLearningAgent(rlMdp, 5, 2, n => 60 / (59 + n));
  episodes = 0;
  render();
  $('info').textContent = t('The agent has never moved; every Q is zero. Run episodes to let it learn.', 'L’agente non si è mai mosso; ogni Q è zero. Lancia episodi per farlo imparare.');
}
function runBatch() { for (let i = 0; i < BATCH; i++) runSingleTrial(agent, rlMdp, Math.random); episodes += BATCH; }

const ACT = { '1,0': '>', '0,1': '^', '-1,0': '<', '0,-1': 'v' };
const ARROW = { '>': '→', '^': '↑', '<': '←', 'v': '↓' };
function greedyChar(s) {
  let best = null, bv = -Infinity;
  for (const a of rlMdp.actions(s)) { if (!a) continue; const v = agent.q(s, a); if (v > bv) { bv = v; best = a; } }
  return best ? ACT[best.join(',')] : '';
}
function maxQ(s) { let m = -Infinity; for (const a of rlMdp.actions(s)) { if (!a) continue; m = Math.max(m, agent.q(s, a)); } return m === -Infinity ? 0 : m; }

// ------------------------------------------------------------------ drawing
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
const PAD = 7, CS = 96, GAP = 6, COLS = 4, ROWS = 3;
// the grid is known, so we do not rely on how the RL GridMDP stores its states
const OBST = '1,1', TERMSET = new Set(['3,2', '3,1']);
const isState = (x, y) => `${x},${y}` !== OBST;
const sx = x => PAD + x * (CS + GAP), sy = y => PAD + (ROWS - 1 - y) * (CS + GAP);
const colour = v => v >= 0
  ? `color-mix(in srgb, #3f7d4e ${Math.round(clamp01(v) * 70)}%, var(--ground))`
  : `color-mix(in srgb, #b03a54 ${Math.round(clamp01(-v) * 70)}%, var(--ground))`;

function render() {
  const svg = $('grid'); svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${PAD * 2 + COLS * (CS + GAP) - GAP} ${PAD * 2 + ROWS * (CS + GAP) - GAP}`);
  let match = 0;
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const s = `${x},${y}`, X = sx(x), Y = sy(y);
    if (!isState(x, y)) { el('rect', { x: X, y: Y, width: CS, height: CS, rx: 8, class: 'mc block' }, svg); continue; }
    const term = TERMSET.has(s), v = term ? rlMdp.R(s) : maxQ(s);
    el('rect', { x: X, y: Y, width: CS, height: CS, rx: 8, class: 'mc' + (term ? ' term' : ''), style: `fill:${colour(v)}` }, svg);
    el('text', { x: X + CS / 2, y: Y + CS / 2 - (term ? 3 : 6), class: 'mv', style: 'fill:var(--ink)' }, svg).textContent =
      term ? (v > 0 ? '+1' : '−1') : v.toFixed(2);
    if (!term) {
      const gc = greedyChar(s), opt = OPT[ROWS - 1 - y][x];
      const ok = gc && gc === opt; if (ok) match++;
      const a = el('text', { x: X + CS / 2, y: Y + CS - 16, class: 'ar show', style: `font:600 24px 'IBM Plex Mono',monospace;text-anchor:middle;fill:${ok ? 'var(--gold)' : 'var(--ink-soft)'}` }, svg);
      a.textContent = ARROW[gc] || '';
    }
  }
  $('eps').textContent = episodes;
  $('match').textContent = episodes ? `${match}/9` : '—';
  const done = match === 9;
  $('event').textContent = episodes === 0
    ? t('Press Step to run a batch of episodes, or Play to keep learning.', 'Premi Passo per un gruppo di episodi, o Avvia per continuare a imparare.')
    : done ? t(`After ${episodes} episodes the greedy policy matches the optimal one in every cell.`, `Dopo ${episodes} episodi la politica greedy combacia con l’ottima in ogni cella.`)
      : t(`${episodes} episodes; ${match} of 9 cells already match the optimal policy (gold arrows).`, `${episodes} episodi; ${match} celle su 9 combaciano già con l’ottima (frecce oro).`);
  $('hint').textContent = episodes === 0
    ? t('Gold arrows are cells that already agree with value iteration; grey arrows are still being learned.', 'Le frecce oro sono celle già d’accordo con la value iteration; le grigie si stanno ancora imparando.')
    : done ? t('Learned purely from trial and error, with no model of the world.', 'Imparato solo per tentativi, senza alcun modello del mondo.')
      : t('Keep running: the far cells are visited rarely, so they settle last.', 'Continua: le celle lontane si visitano di rado, quindi si assestano per ultime.');
  if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$('info').parentElement]).catch(() => {});
}

function step() { runBatch(); render(); }
function stop() { clearInterval(timer); timer = null; $('play').textContent = t('Play', 'Avvia'); }
function play() { if (timer) return stop(); $('play').textContent = t('Pause', 'Pausa'); timer = setInterval(() => { runBatch(); render(); if (episodes >= 4000) stop(); }, 300); }

function words() {
  document.title = t('Reinforcement learning', 'Apprendimento per rinforzo');
  $('step').textContent = t('Run episodes', 'Lancia episodi'); $('reset').textContent = t('Reset', 'Ricomincia');
  $('play').textContent = timer ? t('Pause', 'Pausa') : t('Play', 'Avvia');
}
$('step').onclick = step; $('play').onclick = play; $('reset').onclick = reset;
onLang(() => { words(); render(); });
words(); reset();
