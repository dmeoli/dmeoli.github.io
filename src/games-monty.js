// The Monty Hall game (a Bayesian-reasoning exercise of Russell and Norvig):
// pick one of three doors, the host opens another to show a goat, then you keep
// your door or switch to the last one. Switching wins two times out of three,
// because your first pick hides the car only one time out of three; this scene
// lets you play and keeps the tally of both strategies, which settle onto 1/3
// and 2/3. Pure chance, no aima module needed.

import { t, onLang } from './i18n.js';

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n);

let car, picked, opened, phase, tally, timer = null;
// tally.stay / tally.switch = { w: wins, n: games }

function reset() {
  stop();
  tally = { stay: { w: 0, n: 0 }, switch: { w: 0, n: 0 } };
  newRound();
  stats();
}
function newRound() {
  car = rnd(3); picked = null; opened = null; phase = 'pick';
  render();
  say(t('Pick a door. One hides a car; the other two, goats.', 'Scegli una porta. Una nasconde un’auto; le altre due, capre.'));
}

function pick(i) {
  if (phase !== 'pick') return;
  picked = i;
  // the host opens a door that is not the pick and not the car
  const others = [0, 1, 2].filter(d => d !== picked && d !== car);
  opened = others[rnd(others.length)];
  phase = 'decide';
  render();
  say(t(`The host opens door ${opened + 1}: a goat. Keep door ${picked + 1}, or switch to door ${other() + 1}?`,
    `Il conduttore apre la porta ${opened + 1}: una capra. Tieni la ${picked + 1}, o passi alla ${other() + 1}?`));
}
const other = () => [0, 1, 2].find(d => d !== picked && d !== opened);

function decide(sw) {
  if (phase !== 'decide') return;
  const final = sw ? other() : picked;
  const win = final === car;
  const k = sw ? 'switch' : 'stay';
  tally[k].n++; if (win) tally[k].w++;
  picked = final; phase = 'reveal';
  render(); stats();
  say(win
    ? t(`Door ${final + 1} hides the car — you win! (${sw ? 'switched' : 'stayed'})`, `La porta ${final + 1} nasconde l’auto — hai vinto! (${sw ? 'hai cambiato' : 'hai tenuto'})`)
    : t(`Door ${final + 1} hides a goat — you lose. (${sw ? 'switched' : 'stayed'})`, `La porta ${final + 1} nasconde una capra — hai perso. (${sw ? 'hai cambiato' : 'hai tenuto'})`));
}

// simulate many games counterfactually: for each, stay wins iff the pick is the
// car, switch wins iff it is not; both tallies grow from the same games
function simulate(m) {
  for (let i = 0; i < m; i++) {
    const c = rnd(3), p = rnd(3);
    tally.stay.n++; if (p === c) tally.stay.w++;
    tally.switch.n++; if (p !== c) tally.switch.w++;
  }
  stats();
  say(t(`Simulated ${m} games with each strategy.`, `Simulati ${m} giochi con ciascuna strategia.`));
}
function play() {
  if (timer) { stop(); return; }
  $('auto').textContent = t('Stop', 'Ferma');
  timer = setInterval(() => { simulate(25); if (tally.stay.n >= 5000) stop(); }, 80);
}
function stop() { clearInterval(timer); timer = null; const a = $('auto'); if (a) a.textContent = t('Auto-play', 'Gioca da solo'); }

// ------------------------------------------------------------------ view
const EMOJI = { car: '🚗', goat: '🐐' };
function render() {
  const box = $('doors'); box.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const reveal = phase === 'reveal' || i === opened;      // opened door and the final reveal are face-up
    const d = document.createElement('button'); d.type = 'button';
    d.className = 'door' + (reveal ? ' open' : '') + (i === picked ? ' picked' : '') + (i === opened ? ' goat' : '');
    if (phase === 'reveal' && i === car) d.className += ' win';
    d.innerHTML = `<div class="door-in"><span class="front">${i + 1}</span><span class="back">${i === car ? EMOJI.car : EMOJI.goat}</span></div>`;
    d.disabled = phase !== 'pick';
    d.onclick = () => pick(i);
    box.appendChild(d);
  }
  // decision controls
  $('decide').style.display = phase === 'decide' ? '' : 'none';
  $('again').style.display = phase === 'reveal' ? '' : 'none';
  if (phase === 'decide') {
    $('stay').textContent = t(`Stay on ${picked + 1}`, `Tieni la ${picked + 1}`);
    $('switch').textContent = t(`Switch to ${other() + 1}`, `Cambia alla ${other() + 1}`);
  }
}

function bar(k, theo) {
  const o = tally[k], r = o.n ? o.w / o.n : 0;
  $(k + 'rate').textContent = o.n ? (100 * r).toFixed(1) + '%' : '—';
  $(k + 'cnt').textContent = `${o.w}/${o.n}`;
  $(k + 'fill').style.width = (100 * r).toFixed(1) + '%';
  $(k + 'theo').style.left = (100 * theo).toFixed(1) + '%';
}
function stats() { bar('stay', 1 / 3); bar('switch', 2 / 3); }

function say(s) { $('event').textContent = s; }

function words() {
  document.title = t('Monty Hall', 'Monty Hall');
  $('auto').textContent = timer ? t('Stop', 'Ferma') : t('Auto-play', 'Gioca da solo');
  $('reset').textContent = t('Reset', 'Azzera');
  $('again').textContent = t('Play again', 'Gioca ancora');
  $('staylbl').textContent = t('Stay', 'Tieni');
  $('switchlbl').textContent = t('Switch', 'Cambia');
  if (phase === 'decide') { $('stay').textContent = t(`Stay on ${picked + 1}`, `Tieni la ${picked + 1}`); $('switch').textContent = t(`Switch to ${other() + 1}`, `Cambia alla ${other() + 1}`); }
  if (phase === 'pick') say(t('Pick a door. One hides a car; the other two, goats.', 'Scegli una porta. Una nasconde un’auto; le altre due, capre.'));
}

$('stay').onclick = () => decide(false);
$('switch').onclick = () => decide(true);
$('again').onclick = () => newRound();
$('auto').onclick = play;
$('reset').onclick = () => reset();
onLang(words);
words();
reset();
