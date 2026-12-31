/* Beta only: tap the roulette wheel on For You to open the whole table and spread 10p chips over it.
   The server spins and pays (play_roulette_table). */
import { BRAND } from './brand.js';
import { money, pence, pocketColour, pounds, wheelSpin, FLAT } from './rules.js';
import { API } from './api.js';
import { S } from './state.js';
import { renderBalances } from './pages.js';
import { Bank, cap, sleep, wheelSVG } from './games.js';
import { GameWindow } from './window.js';

export function useRouletteTable({ rpc }) {
  const CHIP = 10,
    MOST = BRAND.stake; // pence: one chip, and the most on one spin
  const NAMES = {
    red: 'Red',
    black: 'Black',
    odd: 'Odd',
    even: 'Even',
    half1: '1–18',
    half2: '19–36',
    dz1: '1st 12',
    dz2: '2nd 12',
    dz3: '3rd 12',
    col1: '2 to 1',
    col2: '2 to 1',
    col3: '2 to 1',
  };

  let chips = {},
    placed = [],
    busy = false,
    rot = 0,
    ball = 0,
    win = null,
    box = null;
  const total = () => Object.values(chips).reduce((a, b) => a + b, 0);

  /* Laid out as a table is: nought at the top, three columns of numbers, dozens and even money down the side. */
  const spot = (id, label, row, col, cls = '', aria = label) =>
    `<button class="rt-spot ${cls}" style="grid-row:${row};grid-column:${col}" data-spot="${id}" data-label="${aria}"><span>${label}</span><i hidden></i></button>`;
  const grid = () =>
    spot('n0', '0', 1, '3/6', 'rt-zero') +
    Array.from({ length: 36 }, (_, i) =>
      spot(
        'n' + (i + 1),
        `<em class="rt-${pocketColour(i + 1)}">${i + 1}</em>`,
        Math.floor(i / 3) + 2,
        (i % 3) + 3,
        '',
        `${i + 1} ${pocketColour(i + 1)}`,
      ),
    ).join('') +
    [1, 2, 3].map(c => spot('col' + c, '2:1', 14, c + 2, 'rt-small', 'Column ' + c)).join('') +
    [1, 2, 3].map(d => spot('dz' + d, NAMES['dz' + d], `${d * 4 - 2}/span 4`, 2, 'rt-side')).join('') +
    ['half1', 'even', 'red', 'black', 'odd', 'half2']
      .map((k, i) =>
        spot(
          k,
          k === 'red' || k === 'black' ? `<em class="rt-diamond rt-${k}"></em>` : NAMES[k].toUpperCase(),
          `${i * 2 + 2}/span 2`,
          1,
          'rt-side',
          NAMES[k],
        ),
      )
      .join('');

  function paint() {
    if (!box) return;
    for (const b of box.querySelectorAll('[data-spot]')) {
      const on = chips[b.dataset.spot] || 0,
        chip = b.querySelector('i');
      chip.hidden = !on;
      chip.textContent = on ? (on < MOST ? on : FLAT) : '';
      b.setAttribute('aria-label', b.dataset.label + (on ? `, ${pounds(on)} on it` : ''));
      b.disabled = busy;
    }
    const sum = total();
    box.querySelector('.rt-total').textContent = sum ? `${pounds(sum)} on the table` : 'Tap a spot to put 10p on it';
    box.querySelector('[data-rt="undo"]').disabled = busy || !placed.length;
    box.querySelector('[data-rt="clear"]').disabled = busy || !sum;
    const spin = box.querySelector('[data-rt="spin"]');
    spin.disabled = busy || !sum || sum > Math.round(S.balance * 100);
    spin.textContent = busy
      ? 'No more bets…'
      : sum > Math.round(S.balance * 100)
        ? 'Not enough balance'
        : sum
          ? `Spin for ${pounds(sum)}`
          : 'Spin';
  }

  const say = text => {
    if (box) box.querySelector('.rt-say').textContent = text;
  };

  function put(id) {
    if (total() >= MOST) return say(`${money(1)} is the most on one spin`);
    chips[id] = (chips[id] || 0) + CHIP;
    placed.push(id);
    box.querySelectorAll('.rt-won').forEach(b => b.classList.remove('rt-won'));
    say('');
    paint();
  }

  async function spin() {
    if (busy || !total()) return;
    busy = true;
    say('');
    box.querySelectorAll('.rt-won').forEach(b => b.classList.remove('rt-won'));
    paint();
    const bet = { ...chips },
      key = crypto.randomUUID(),
      args = { p_chips: bet, p_key: key };
    let v;
    try {
      v = await API.sure('play_roulette_table', args);
    } catch (e) {
      busy = false;
      paint();
      return say(API.why(e));
    }
    S.balance = (v.balance - v.payout) / 100;
    renderBalances();
    paint();
    box.querySelector('.rt-scroll').scrollTo({ top: 0, behavior: 'smooth' });
    ({ rot, ball } = wheelSpin(rot, ball, v.pocket));
    turn();
    box.querySelector('.hub').innerHTML = '<span class="logo-mask"></span>';
    await sleep(3400);
    S.balance = v.balance / 100;
    renderBalances();
    const payout = v.payout / 100,
      staked = v.stake / 100;
    Bank.record(
      'Roulette',
      `Table · landed ${v.pocket} ${pocketColour(v.pocket)}`,
      staked,
      payout,
      staked ? pence(payout / staked) : 0,
    );
    busy = false;
    if (!box) return;
    box.querySelector('.hub').innerHTML =
      `<b class="ink-${pocketColour(v.pocket)}">${v.pocket}</b><small>${pocketColour(v.pocket).toUpperCase()}</small>`;
    box.querySelector(`[data-spot="n${v.pocket}"]`).classList.add('rt-won');
    say(
      `${v.pocket} ${cap(pocketColour(v.pocket))}. ${payout ? `${money(payout)} back from ${money(staked)}.` : 'No win this time.'}`,
    );
    paint();
  }

  function turn() {
    box.querySelector('.spinner').style.transform = `rotate(${rot}deg)`;
    box.querySelector('.ballring').style.transform = `rotate(${ball}deg)`;
  }

  function open() {
    if (box) return;
    win = GameWindow.open({
      cls: 'rt',
      title: 'Roulette',
      game: 'roulette',
      label: 'Roulette table',
      closed: () => {
        box = null;
      },
      body: `<div class="rt-scroll">
        <div class="rt-wheel"><div class="wheel"><div class="spinner">${wheelSVG()}</div><div class="ballring"><span></span></div><div class="hub"><span class="logo-mask"></span></div></div></div>
        <p class="rt-say" role="status"></p>
        <div class="rt-grid">${grid()}</div>
        <p class="rt-note">10p a tap, up to ${FLAT} a spin, on one spot or split. A number pays 36×, a dozen or column 3×, the rest 2×, your chip included. Pretend money.</p>
      </div>
      <div class="rt-foot"><p class="rt-total"></p><div><button class="gbtn secondary" data-rt="undo">Undo</button><button class="gbtn secondary" data-rt="clear">Clear</button><button class="gbtn primary" data-rt="spin">Spin</button></div></div>`,
    });
    box = win.el;
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.spot) return put(b.dataset.spot);
      if (b.dataset.rt === 'spin') return spin();
      if (b.dataset.rt === 'clear') {
        chips = {};
        placed = [];
      }
      if (b.dataset.rt === 'undo') {
        const id = placed.pop();
        if (id && !(chips[id] -= CHIP)) delete chips[id];
      }
      say('');
      paint();
    });
    turn();
    paint();
  }

  document.addEventListener('click', e => {
    if (e.target.closest?.('.wheel-stage .wheel')) open();
  });

  return { open };
}
