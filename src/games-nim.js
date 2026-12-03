// Nim, played against perfect play. There are a few heaps of tokens; the two
// players take turns, each removing one or more tokens from a single heap, and
// whoever takes the last token wins (normal play; a misère switch makes the
// last token lose). The computer never loses from a winning position, and the
// reason is one number: the nim-sum, the bitwise XOR of the heap sizes. A
// position with nim-sum 0 is lost for the player to move; from any other the
// winning move is the one that makes the nim-sum 0, and the scene shows that
// number and the move the computer finds (Bouton's theorem, Sprague-Grundy).

import { t, onLang } from './i18n.js';

const $ = id => document.getElementById(id);
let heaps, turn, over, misere, aiWinsLast = false;

const nimsum = h => h.reduce((a, b) => a ^ b, 0);
const total = h => h.reduce((a, b) => a + b, 0);
const ones = h => h.filter(x => x === 1).length;

// the perfect move for the side to move, returning {heap, take} or null
function bestMove(h) {
  const nz = h.filter(x => x > 0).length;
  if (!misere) {
    const x = nimsum(h);
    if (x !== 0) for (let i = 0; i < h.length; i++) { const t = h[i] ^ x; if (t < h[i]) return { heap: i, take: h[i] - t }; }
  } else {
    // misère: play normal Nim until exactly one heap of size >1 remains, then
    // leave an odd number of heaps of 1
    const big = h.filter(x => x > 1).length;
    if (big > 0) {
      if (big === 1) { // move to leave an odd count of 1-heaps (so opponent faces even 1s)
        const i = h.findIndex(x => x > 1);
        const leaveOnes = (ones(h) % 2 === 0) ? 1 : 0;
        return { heap: i, take: h[i] - leaveOnes };
      }
      const x = nimsum(h);
      if (x !== 0) for (let i = 0; i < h.length; i++) { const t = h[i] ^ x; if (t < h[i]) return { heap: i, take: h[i] - t }; }
    }
  }
  // losing position (or misère all-ones): take one from the largest non-empty heap
  let bi = -1; for (let i = 0; i < h.length; i++) if (h[i] > 0 && (bi < 0 || h[i] > h[bi])) bi = i;
  return bi < 0 ? null : { heap: bi, take: 1 };
}

function reset() {
  const n = +($('heaps') ? $('heaps').value : 4);
  heaps = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));
  turn = 'you'; over = false; render();
  say(t('Your turn. Remove tokens from one row by clicking a token.', 'Tocca a te. Togli dei gettoni da una riga cliccando un gettone.'));
}
function human(i, keep) {               // keep = tokens left in heap i after the move
  if (over || turn !== 'you' || keep >= heaps[i]) return;
  heaps[i] = keep; afterMove('you'); render();
  if (!over) setTimeout(ai, 420);
}
function ai() {
  if (over) return;
  const m = bestMove(heaps);
  if (!m) return;
  heaps[m.heap] -= m.take;
  say(t(`The computer takes ${m.take} from row ${m.heap + 1}.`, `Il calcolatore toglie ${m.take} dalla riga ${m.heap + 1}.`));
  afterMove('ai'); render();
}
function afterMove(who) {
  if (total(heaps) === 0) {           // the mover took the last token
    over = true;
    const moverWins = !misere;         // normal: taker of last wins; misère: loses
    const youWon = (who === 'you') === moverWins;
    say(youWon ? t('You took the last token — you win!', 'Hai preso l’ultimo gettone — hai vinto!')
               : t('The computer wins.', 'Vince il calcolatore.'));
    $('event').className = 'event ' + (youWon ? 'done' : 'over');
    return;
  }
  turn = who === 'you' ? 'ai' : 'you';
}

// ------------------------------------------------------------------ view
function render() {
  const box = $('heapbox'); box.replaceChildren();
  heaps.forEach((n, i) => {
    const row = document.createElement('div'); row.className = 'heap';
    const lab = document.createElement('span'); lab.className = 'hlab'; lab.textContent = t(`row ${i + 1}`, `riga ${i + 1}`); row.appendChild(lab);
    const toks = document.createElement('div'); toks.className = 'toks';
    for (let k = 0; k < n; k++) {
      const tk = document.createElement('button'); tk.type = 'button'; tk.className = 'tok';
      tk.disabled = over || turn !== 'you';
      // clicking the k-th token (from the left) removes it and all to its right → keep = k
      if (!tk.disabled) tk.onmouseenter = () => row.querySelectorAll('.tok').forEach((e, j) => e.classList.toggle('ghost', j >= k));
      if (!tk.disabled) tk.onmouseleave = () => row.querySelectorAll('.tok').forEach(e => e.classList.remove('ghost'));
      tk.onclick = () => human(i, k);
      toks.appendChild(tk);
    }
    row.appendChild(toks);
    const cnt = document.createElement('span'); cnt.className = 'hcnt'; cnt.textContent = n; row.appendChild(cnt);
    box.appendChild(row);
  });
  const x = nimsum(heaps);
  $('nimbits').innerHTML = heaps.map(h => h.toString(2).padStart(3, '0')).join('<br>') + '<hr>' + x.toString(2).padStart(3, '0');
  $('nimval').textContent = x;
  $('nimnote').textContent = over ? '' : x === 0
    ? t('nim-sum 0: the position is lost for the side to move — if you play on, the computer answers to keep it 0.', 'nim-sum 0: la posizione è persa per chi muove — se continui, il calcolatore risponde per tenerlo 0.')
    : t('nim-sum ≠ 0: the side to move can win; the computer, when it moves, picks the move that makes it 0.', 'nim-sum ≠ 0: chi muove può vincere; il calcolatore, quando tocca a lui, sceglie la mossa che lo porta a 0.');
}
function say(s) { $('event').textContent = s; if (!/win|vinto|wins|Vince/.test(s)) $('event').className = 'event'; }

function words() {
  document.title = t('Nim', 'Nim');
  $('new').textContent = t('New game', 'Nuova partita');
  $('mislab').textContent = t('misère (last to take loses)', 'misère (chi prende l’ultimo perde)');
  $('heapslab').textContent = t('rows', 'righe');
  $('nimsumlab').textContent = t('nim-sum (XOR of the rows)', 'nim-sum (XOR delle righe)');
  if (heaps) render();
}

$('new').onclick = reset;
$('mis').onchange = () => { misere = $('mis').checked; reset(); };
$('heaps').onchange = reset;
onLang(words);
misere = false;
reset();
words();
