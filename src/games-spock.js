// Rock–paper–scissors–lizard–Spock against a predictor. People are poor random
// generators, so the computer here does not strategize: it keeps the frequency
// of the reader's moves and of what they play right after each move (an order-1
// Markov model), guesses the next gesture and plays the one that beats it. It
// commits before the reader clicks, so the round is fair; with any pattern in
// the reader's play its win rate rises above the 40% of pure chance.

import { t, onLang } from './i18n.js';

const $ = id => document.getElementById(id);
const MOVES = ['rock', 'paper', 'scissors', 'lizard', 'spock'];
const EMO = { rock: '✊', paper: '✋', scissors: '✌️', lizard: '🦎', spock: '🖖' };
const NM = { rock: ['Rock', 'Sasso'], paper: ['Paper', 'Carta'], scissors: ['Scissors', 'Forbice'], lizard: ['Lizard', 'Lucertola'], spock: ['Spock', 'Spock'] };
const nm = m => t(NM[m][0], NM[m][1]);
// each gesture beats these two
const BEATS = { rock: ['scissors', 'lizard'], paper: ['rock', 'spock'], scissors: ['paper', 'lizard'], lizard: ['spock', 'paper'], spock: ['scissors', 'rock'] };
const beats = (a, b) => BEATS[a].includes(b);
const VERB = {
  'rock,scissors': ['crushes', 'spacca'], 'rock,lizard': ['crushes', 'schiaccia'],
  'paper,rock': ['covers', 'copre'], 'paper,spock': ['disproves', 'confuta'],
  'scissors,paper': ['cut', 'tagliano'], 'scissors,lizard': ['decapitate', 'decapitano'],
  'lizard,spock': ['poisons', 'avvelena'], 'lizard,paper': ['eats', 'mangia'],
  'spock,scissors': ['smashes', 'spacca'], 'spock,rock': ['vaporizes', 'vaporizza'],
};

let freq, trans, last, score, committed, predInfo, timer = null, lastRound = null;

function reset() {
  stop();
  freq = Object.fromEntries(MOVES.map(m => [m, 0]));
  trans = Object.fromEntries(MOVES.map(m => [m, Object.fromEntries(MOVES.map(n => [n, 0]))]));
  last = null; score = { rounds: 0, you: 0, ai: 0, tie: 0 }; lastRound = null;
  commit();
  render();
  say(t('Pick a gesture — the computer has already committed its move.', 'Scegli un gesto — il calcolatore ha già deciso la sua mossa.'));
}

// guess the reader's next move and commit the counter, from the history so far
function commit() {
  const useTrans = last && Object.values(trans[last]).some(v => v > 0);
  const dist = useTrans ? trans[last] : (Object.values(freq).some(v => v > 0) ? freq : null);
  let pred;
  if (!dist) pred = MOVES[Math.floor(Math.random() * 5)];
  else { let best = -1; pred = MOVES[0]; for (const m of MOVES) if (dist[m] > best) { best = dist[m]; pred = m; } }
  predInfo = { pred, useTrans };
  const beaters = MOVES.filter(m => beats(m, pred));
  committed = beaters[Math.floor(Math.random() * beaters.length)];
}

function play(you) {
  const ai = committed, predWas = predInfo.pred;
  let res;
  if (you === ai) { res = 'tie'; score.tie++; }
  else if (beats(you, ai)) { res = 'you'; score.you++; }
  else { res = 'ai'; score.ai++; }
  score.rounds++;
  freq[you]++; if (last) trans[last][you]++;
  last = you;
  lastRound = { you, ai, res, predWas, hit: predWas === you };
  commit();                                 // commit for the next round
  render();
}

// ------------------------------------------------------------------ view
function render() {
  // gestures
  const g = $('gestures'); g.replaceChildren();
  for (const m of MOVES) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gesture'; b.disabled = !!timer;
    b.innerHTML = `<span class="emo">${EMO[m]}</span><span>${nm(m)}</span>`;
    b.onclick = () => play(m);
    g.appendChild(b);
  }
  // reveal
  const rv = $('reveal');
  if (!lastRound) rv.innerHTML = `<div class="side"><span class="emo">❔</span><span class="who">${t('you', 'tu')}</span></div><span class="vs">${t('vs', 'contro')}</span><div class="side ai"><span class="emo">❔</span><span class="who">${t('computer', 'calcolatore')}</span></div>`;
  else {
    const L = lastRound;
    rv.innerHTML = `<div class="side${L.res === 'you' ? ' win' : ''}"><span class="emo">${EMO[L.you]}</span><span class="who">${t('you', 'tu')}</span></div><span class="vs">${t('vs', 'contro')}</span><div class="side ai${L.res === 'ai' ? ' win' : ''}"><span class="emo">${EMO[L.ai]}</span><span class="who">${t('computer', 'calcolatore')}</span></div>`;
    say(outcome(L));
  }
  // what the computer is doing
  guessPanel();
  // win rates
  bar('you', score.you); bar('ai', score.ai);
  $('yourate').textContent = score.rounds ? (100 * score.you / score.rounds).toFixed(0) + '%' : '—';
  $('airate').textContent = score.rounds ? (100 * score.ai / score.rounds).toFixed(0) + '%' : '—';
  $('youcnt').textContent = `${score.you}/${score.rounds}`;
  $('aicnt').textContent = `${score.ai}/${score.rounds}`;
  // rules (once)
  if (!$('rules').childElementCount) rules();
}
function bar(k, w) { $(k + 'fill').style.width = (score.rounds ? 100 * w / score.rounds : 0).toFixed(1) + '%'; }

function outcome(L) {
  if (L.res === 'tie') return t(`Tie — both played ${NM[L.you][0]}.`, `Pareggio — entrambi ${NM[L.you][1]}.`);
  const win = L.res === 'you' ? L.you : L.ai, lose = L.res === 'you' ? L.ai : L.you;
  const v = VERB[win + ',' + lose];
  const phrase = t(`${EMO[win]} ${NM[win][0]} ${v[0]} ${EMO[lose]} ${NM[lose][0]}`, `${EMO[win]} ${NM[win][1]} ${v[1]} ${EMO[lose]} ${NM[lose][1]}`);
  return L.res === 'you' ? t(`You win: ${phrase}.`, `Vinci tu: ${phrase}.`) : t(`The computer wins: ${phrase}.`, `Vince il calcolatore: ${phrase}.`);
}

function guessPanel() {
  const useT = predInfo.useTrans;
  const src = last && useT
    ? t(`after your ${EMO[last]} you most often play`, `dopo il tuo ${EMO[last]} giochi più spesso`)
    : t('from your move frequencies', 'dalle frequenze delle tue mosse');
  let txt;
  if (score.rounds === 0) txt = t('No history yet — the first guess is random.', 'Ancora nessuna storia — la prima previsione è a caso.');
  else txt = t(`It expects <b>${EMO[predInfo.pred]} ${NM[predInfo.pred][0]}</b> next (${src}) and has committed <b>${EMO[committed]} ${NM[committed][0]}</b> to beat it.`,
    `Si aspetta <b>${EMO[predInfo.pred]} ${NM[predInfo.pred][1]}</b> (${src}) e ha scelto <b>${EMO[committed]} ${NM[committed][1]}</b> per batterlo.`);
  if (lastRound) txt += ' ' + (lastRound.hit ? t('Last round it guessed right.', 'Nell\'ultima mano ha indovinato.') : t('Last round it guessed wrong.', 'Nell\'ultima mano ha sbagliato.'));
  $('guess').innerHTML = txt;
  // frequency bars (your moves), the predicted one in gold
  const dist = (last && predInfo.useTrans) ? trans[last] : freq;
  const mx = Math.max(1, ...MOVES.map(m => dist[m]));
  const box = $('freq'); box.replaceChildren();
  for (const m of MOVES) {
    const d = document.createElement('div'); d.className = 'fb' + (m === predInfo.pred && score.rounds ? ' pred' : '');
    d.innerHTML = `<div class="bar"><i style="height:${100 * dist[m] / mx}%"></i></div><span>${EMO[m]}</span><span>${dist[m]}</span>`;
    box.appendChild(d);
  }
}

function rules() {
  const box = $('rules'); box.replaceChildren();
  for (const key in VERB) {
    const [w, l] = key.split(','), v = VERB[key];
    const d = document.createElement('div');
    d.innerHTML = `<span>${EMO[w]}</span><span>${t(v[0], v[1])}</span><span>${EMO[l]}</span>`;
    box.appendChild(d);
  }
}

function say(s) { $('event').textContent = s; }

// a biased virtual player, to show the predictor learning: favors rock and
// tends to repeat its last move
function auto() {
  if (timer) { stop(); render(); return; }
  $('auto').textContent = t('Stop', 'Ferma');
  let prev = null;
  timer = setInterval(() => {
    let m;
    if (prev && Math.random() < 0.35) m = prev;                 // repeat
    else m = Math.random() < 0.4 ? 'rock' : MOVES[Math.floor(Math.random() * 5)];
    prev = m; play(m);
    if (score.rounds >= 400) { stop(); render(); }
  }, 45);
  render();
}
function stop() { clearInterval(timer); timer = null; const a = $('auto'); if (a) a.textContent = t('Auto (biased bot)', 'Auto (bot sbilanciato)'); }

function words() {
  document.title = t('Rock paper scissors lizard Spock', 'Sasso carta forbice lucertola Spock');
  $('reset').textContent = t('Reset', 'Azzera');
  $('auto').textContent = timer ? t('Stop', 'Ferma') : t('Auto (biased bot)', 'Auto (bot sbilanciato)');
  $('youlbl').textContent = t('You', 'Tu'); $('ailbl').textContent = t('Computer', 'Calcolatore');
  render();
}

$('reset').onclick = reset;
$('auto').onclick = auto;
onLang(words);
reset();
