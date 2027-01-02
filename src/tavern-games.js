/* Beta only, on trial: the other games' table views, in the same woodcut as Farkle's (tavern.js). Each is another view of
   the same model in games.js, server-matches.js or liars.js, with the same taps. */
import { ROULETTE_BETS, STAKE, aceValues, handScore, money, pence, pocketColour } from './rules.js';
import { esc } from './helpers.js';
import {
  Bank,
  Blackjack,
  Coin,
  Crash,
  GAME_VIEWS,
  H2H,
  OUTCOMES,
  Roulette,
  SUIT_PATH,
  boxTotal,
  cap,
  rankLabel,
  x2,
} from './games.js';
import { LIARS } from './liars.js';
import { Social } from './server-social.js';
import { board, friend, press, seat, words } from './tavern.js';
import {
  CARD_BACK,
  FLYING,
  HEADS,
  HIDDEN_DIE,
  KNOCK,
  LIGHTNING,
  TAILS,
  WHEEL_RIM,
  cutCard,
  woodDie,
} from './tavern-art.js';

const HOUSE = 'The House';
const controls = (html, cls = '') => `<div class="tv-controls ${cls}" data-key="controls">${html}</div>`;
const rules = text => `<p class="tv-rules" data-key="rules">${text}</p>`;
const outcome = r => (r.won ? `You won ${money(r.payout)}.` : `You lost ${money(STAKE)}.`);

/* ---- Coin flip ---- */
function coin() {
  const m = Coin,
    r = m.phase === 'settled' ? m.result : null,
    say =
      m.note ||
      (m.busy ? 'It’s in the air…' : r ? `${cap(r.landed)}. ${outcome(r)}` : 'Call it, then flick the coin up.');
  const call = f =>
    `<button class="tv-btn plain" data-act="g" data-g="coin" data-a="select" data-v="${f}" aria-pressed="${m.call === f}" ${m.busy ? 'disabled' : ''}>${cap(f)}</button>`;
  return `${seat({ name: HOUSE, say: r ? (r.won ? 'Well called.' : 'Mine.') : m.phase === 'idle' ? 'Heads or tails?' : '' })}
    ${board(
      `<div class="tc-toss" data-own data-key="coin" role="img" aria-label="${r ? `The coin landed ${r.landed}` : 'The coin'}">
      <i class="tc-shade"></i>${KNOCK}<div class="tc-coin">${'<i></i>'.repeat(5)}<span>${HEADS}</span><span class="back">${TAILS}</span></div></div>`,
      m.busy ? 'tc-up' : '',
    )}
    ${words(
      [
        ['Your call', cap(m.call)],
        ['Stake', money(STAKE)],
        ['Returns', money(STAKE * 1.96)],
      ],
      say,
    )}
    ${controls(call('heads') + call('tails') + press('coin', 'flip', 'Flip', !m.busy && Bank.can()))}
    ${rules(`Heads is the prpht side, tails is the moon. Call it right and you get 1.96 times your stake. A flick bets ${money(STAKE)}, the same as the button.`)}`;
}

/* ---- Multiplier. The number and the crow move every frame, so flyCrow draws those and the rest only changes with the round ---- */
function multiplier() {
  const m = Crash,
    say =
      m.note ||
      {
        idle: 'Let the crow fly, and call it back before the lightning.',
        arming: 'The crow takes off…',
        running: 'Call it back in time.',
        cashed: `Safe. ${money(m.lastPayout || 0)} returned.`,
        crashed: `Struck at ${x2(m.round?.crashPoint || m.mult)}. You lost ${money(STAKE)}.`,
      }[m.phase];
  const label = {
    idle: `Fly for ${money(STAKE)}`,
    arming: 'Opening round…',
    running: '<span data-own data-crow="cash"></span>',
  }[m.phase];
  return `${seat({ name: HOUSE, say: m.phase === 'crashed' ? 'Greedy.' : m.phase === 'cashed' ? 'Wisely done.' : '' })}
    ${board(
      `<svg class="tm-sky" data-own data-key="sky" aria-hidden="true"><path class="tm-cuts"/><path class="tm-line"/></svg>
      <b class="tm-x" data-own data-key="x" data-crow="x">${x2(m.mult)}</b>
      <div class="tm-crow" data-own data-key="crow"><div>${LIGHTNING}${FLYING}</div></div>`,
      `tm-${m.phase}`,
    )}
    ${words(m.history.length ? m.history.slice(0, 5).map((p, i) => [i ? '&nbsp;' : 'Last', x2(p)]) : [['Last', '–']], say)}
    ${controls(press('crash', 'act', label || 'Fly again', m.phase !== 'arming' && (m.phase !== 'idle' || Bank.can())))}
    ${rules(`The longer it flies the more it pays, up to ${money(STAKE * 10)}. If lightning strikes first, the stake is gone.`)}`;
}
/* Draws the flight while the window is open. Returns what stops it. */
export function flyCrow() {
  let raf = 0,
    drawn = '';
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const box = document.querySelector('[data-game="tavern-multiplier"]'),
      sky = /** @type {SVGElement | null} */ (box?.querySelector('.tm-sky'));
    if (!box || !sky) return;
    const m = Crash,
      w = sky.clientWidth,
      h = sky.clientHeight,
      last = m.samples[m.samples.length - 1],
      now = [m.phase, m.mult, m.samples.length, last[0], w, h].join();
    // a redraw of the whole table takes the crow's place away
    const crow = /** @type {HTMLElement} */ (box.querySelector('.tm-crow'));
    if (now === drawn && crow.style.transform) return;
    drawn = now;
    const L = 26,
      R = w - 66,
      T = 96,
      B = h - 26,
      xMax = Math.max(last[0], 1.5),
      yMax = Math.max(m.mult * 1.05, 1.6),
      at = ([t, v]) => [L + (t / xMax) * (R - L), B - ((v - 1) / (yMax - 1)) * (B - T)],
      points = m.samples.map(at),
      [x, y] = points[points.length - 1];
    sky
      .querySelector('.tm-line')
      .setAttribute('d', 'M' + points.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L'));
    // the shading under the flight, cut as upright strokes
    let cuts = '',
      i = 0;
    for (let cx = L + 7; cx < x - 2; cx += 11) {
      while (i < points.length - 2 && points[i + 1][0] < cx) i++;
      const [a, b] = [points[i], points[i + 1] || points[i]],
        top = a[1] + (b[1] - a[1]) * Math.min(1, (cx - a[0]) / (b[0] - a[0] || 1)) + 9;
      if (top < B) cuts += `M${cx} ${B}V${top.toFixed(1)}`;
    }
    sky.querySelector('.tm-cuts').setAttribute('d', `M${L - 12} ${B}H${w - 14}${cuts}`);
    crow.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    box.querySelector('[data-crow="x"]').textContent = x2(m.mult);
    const cash = box.querySelector('[data-crow="cash"]');
    if (cash) cash.textContent = `Call it back for ${money(m.payout)}`;
  };
  draw();
  return () => cancelAnimationFrame(raf);
}

/* ---- Roulette ---- */
function roulette() {
  const m = Roulette,
    bet = ROULETTE_BETS[m.bet],
    r = m.phase === 'settled' ? m.result : null,
    colour = r ? pocketColour(r.pocket) : '',
    say =
      m.note ||
      (m.phase === 'committing'
        ? 'The wheel stirs…'
        : m.phase === 'spinning'
          ? 'No more bets.'
          : r
            ? `${r.pocket} ${colour}. ${outcome(r)}`
            : 'Place your bet.');
  const chip = k =>
    `<button class="tv-btn plain tw-${k}" data-act="g" data-g="roulette" data-a="select" data-v="${k}" aria-pressed="${m.bet === k}" ${m.busy ? 'disabled' : ''} aria-label="${ROULETTE_BETS[k].label}, pays ${ROULETTE_BETS[k].mult} times">${ROULETTE_BETS[k].label} <i>${ROULETTE_BETS[k].mult}x</i></button>`;
  return `${seat({ name: HOUSE, say: r ? (r.won ? 'Fate smiles.' : 'So it goes.') : '' })}
    ${board(
      `<div class="tw-wheel wheel" data-key="wheel" role="img" aria-label="${r ? `The ball landed in ${r.pocket} ${colour}` : 'The wheel'}">${WHEEL_RIM}
      <div class="spinner" style="transform:rotate(${m.rot}deg)" data-own data-wheel></div>
      <div class="ballring" style="transform:rotate(${m.ball}deg)"><span></span></div>
      <div class="hub">${r ? `<b>${r.pocket}</b>` : `<span class="tw-eye">${CARD_BACK}</span>`}</div></div>`,
      'tw-board',
    )}
    ${words(
      [
        ['On', bet.label],
        ['Stake', money(STAKE)],
        ['Returns', money(pence(STAKE * bet.mult))],
        ['Last', m.history.length ? m.history.slice(0, 2).join(' · ') : '–'],
      ],
      say,
    )}
    ${controls(Object.keys(ROULETTE_BETS).map(chip).join('') + press('roulette', 'spin', `Spin for ${money(STAKE)}`, !m.busy && Bank.can(), 'tv-wide'), 'tw-bets')}`;
}

/* ---- Blackjack ---- */
/** @param {any} card @param {string} key @param {{ down?: boolean, ace?: number, tap?: string, turn?: boolean }} [how] */
function playing(card, key, { down = false, ace, tap = '', turn = false } = {}) {
  if (down) return `<span class="tb-card" data-key="${key}x">${CARD_BACK}</span>`;
  const red = card.suit === 'hearts' || card.suit === 'diamonds',
    name = `${rankLabel(card.rank)} of ${card.suit}`,
    art = cutCard(rankLabel(card.rank), SUIT_PATH[card.suit]),
    cls = `tb-card ${red ? 'red' : ''} ${turn ? 'turn' : ''}`;
  // an ace is a button from the start, so it is not dealt again when it can be switched
  return ace
    ? `<button class="${cls}" data-key="${key}" ${tap || 'disabled'} aria-label="${name}, counting as ${ace}${tap ? '. Switch it' : ''}">${art}<i>${ace}</i></button>`
    : `<span class="${cls}" data-key="${key}" role="img" aria-label="${name}">${art}</span>`;
}
function blackjack(m, g, who) {
  const isDown = i => (m.hole && i === 1) || i >= m.shown,
    up = m.dealer.filter((_, i) => !isDown(i)),
    theirs = m.dealer
      .map((c, i) => playing(c, `d${i}`, { down: isDown(i), turn: !isDown(i) && (m.match || i === 1) }))
      .join(''),
    split = m.hands.length > 1,
    mine = m.hands.filter(h => h.cards.length);
  const hands = mine
    .map((h, n) => {
      const aces = aceValues(h.cards, h.low),
        live = m.phase === 'playerTurn' && n === m.active;
      const cards = h.cards
        .map((c, i) =>
          playing(c, `p${h.id}-${i}`, {
            ace: aces[i],
            tap: live && aces[i] ? `data-act="g" data-g="${g}" data-a="toggleAce" data-v="${i}"` : '',
          }),
        )
        .join('');
      return `<div class="tb-hand ${split && live ? 'live' : ''}" data-key="h${h.id}"><div class="tb-cards n${Math.min(h.cards.length, 7)}">${cards}</div><b>${boxTotal(h)}${h.result && split ? ` ${cap(OUTCOMES[h.result].short.toLowerCase())}` : ''}</b></div>`;
    })
    .join('');
  const pay = m.lastPayout,
    settled = m.phase === 'settled' && !m.match && pay != null,
    soft = m.phase === 'playerTurn' && handScore(m.hands[m.active].cards, m.hands[m.active].low).soft;
  const say =
    m.note ||
    (settled
      ? `${split ? 'Hands played.' : `${OUTCOMES[m.hands[0].result].headline.replace('!', '')}.`} ${pay > m.atRisk ? `You won ${money(pay)}.` : pay === m.atRisk ? 'Stake returned.' : `You lost ${money(m.atRisk - pay)}.`}`
      : m.phase === 'playerTurn'
        ? soft
          ? 'Your call. Tap an ace to switch it.'
          : split
            ? `Hand ${m.active + 1}. Your call.`
            : 'Your call.'
        : m.phase === 'dealerTurn'
          ? m.match
            ? 'Turning the cards…'
            : 'The House plays…'
          : m.phase === 'committing' || m.phase === 'dealing'
            ? 'Dealing…'
            : m.phase === 'idle'
              ? 'Ready when you are.'
              : who.note || '');
  const buttons =
    m.phase === 'playerTurn'
      ? press(g, 'hit', 'Hit', true) +
        press(g, 'act', 'Stand', true, 'bank') +
        (m.canDouble ? press(g, 'double', 'Double', true, 'plain') : '') +
        (m.canSplit ? press(g, 'split', 'Split', true, 'plain') : '')
      : m.match && m.phase !== 'idle'
        ? ''
        : press(
            g,
            'act',
            m.match ? 'Deal' : m.phase === 'settled' ? 'Deal again' : `Deal for ${money(STAKE)}`,
            (m.phase === 'idle' || m.phase === 'settled') && (m.match || Bank.can()),
          );
  return `${seat(who)}
    ${board(
      `<div class="tb-hand theirs" data-key="theirs"><div class="tb-cards n${Math.min(m.dealer.length, 7)}">${theirs}</div>${up.length ? `<b>${handScore(up).total}</b>` : ''}</div>
      <div class="tb-mine ${split ? 'split' : ''}" data-key="mine">${hands}</div>`,
      'tb-board',
    )}
    ${words(who.score, say)}
    ${controls(buttons)}
    ${rules(m.match ? 'Closest to 21 without going over takes the hand.' : 'A natural pays 2.5 times your stake. The House stands on 17.')}`;
}
function soloBlackjack() {
  const m = Blackjack,
    won = m.phase === 'settled' && m.lastPayout > m.atRisk,
    lost = m.phase === 'settled' && m.lastPayout < m.atRisk;
  return blackjack(m, 'blackjack', {
    name: HOUSE,
    say: won ? 'Yours.' : lost ? 'Mine.' : m.phase === 'playerTurn' ? 'Well?' : '',
    score: [
      ['Stake', money(m.atRisk || STAKE)],
      ['Last', m.history.length ? m.history.slice(0, 4).map(o => cap(OUTCOMES[o].short.toLowerCase())).join(' · ') : '–'], // prettier-ignore
    ],
  });
}
function friendBlackjack() {
  const match = H2H.open,
    m = H2H.blackjack;
  if (!match || match.game !== 'blackjack' || !m) return '';
  const ending = m.phase === 'dealerTurn'; // the cards are still being turned, so nothing may say who won
  return blackjack(m, 'h2hB', {
    ...friend(match),
    note: Social.state(match),
    score: [
      ['Pot', money((match.stake * 2) / 100)],
      ...(match.target && !ending
        ? [
            ['First to', match.target],
            ['You', match.total],
            ['Them', match.their_total],
          ]
        : []),
    ],
  });
}

/* ---- Liar's Dice, against a friend ---- */
function liars() {
  const m = H2H.open;
  if (!m || m.game !== 'liars' || !m.dice) return '';
  const live = m.status === 'active',
    b = m.bid,
    l = b ? null : m.last, // the last call, until somebody bids again
    many = (q, f) => `${q} × ${f}${q === 1 ? '' : 's'}`,
    die = (n, face) => `<span class="tl-die ${face && (n === face || n === 1) ? 'hit' : ''}">${n ? woodDie(n) : HIDDEN_DIE}</span>`,
    row = (dice, face, label) => `<div class="tl-row" role="img" aria-label="${label}">${dice.map(n => die(n, face)).join('')}</div>`; // prettier-ignore
  const t = live && m.my_turn ? LIARS.turn(m) : null;
  const called = l
    ? `${l.i_called ? 'You' : m.with_name} called liar on ${many(l.q, l.f)}. There ${l.count === 1 ? 'was' : 'were'} ${l.count}, so ${l.i_lost ? 'you' : m.with_name} lost${m.target ? ' a die' : ''}.`
    : '';
  const face = n =>
    `<button class="tl-face" data-act="liar.face" data-n="${n}" aria-label="${n}s" aria-pressed="${t.f === n}">${woodDie(n)}</button>`;
  const buttons = !t
    ? ''
    : `<div class="tl-pick"><button class="tv-btn plain" data-act="liar.less" aria-label="Fewer" ${t.q <= Math.max(1, b?.q ?? 1) ? 'disabled' : ''}>−</button><b>${t.q}</b><button class="tv-btn plain" data-act="liar.more" aria-label="More" ${t.q >= t.most ? 'disabled' : ''}>+</button>${[2, 3, 4, 5, 6].map(face).join('')}</div>
      <button class="tv-btn" data-act="liar.bid" ${t.ok && !t.busy ? '' : 'disabled'}>Bid ${many(t.q, t.f)}</button>
      ${b ? `<button class="tv-btn bank" data-act="liar.call" ${t.busy ? 'disabled' : ''}>Liar!</button>` : ''}`;
  const hidden = Array.from({ length: m.their_total }, () => 0);
  return `${seat({ ...friend(m), say: b && !b.mine ? `${many(b.q, b.f)}.` : '' })}
    ${board(
      `<div class="tl-theirs" data-key="theirs">${l ? row(l.theirs, l.f, `Their dice: ${l.theirs.join(', ')}`) : row(hidden, 0, `${m.their_total} hidden dice`)}</div>
      ${b ? `<p class="tl-bid" data-key="bid"><small>${b.mine ? 'You' : esc(m.with_name)} bid</small>${many(b.q, b.f)}</p>` : l ? `<p class="tl-bid" data-key="last"><small>Last bid</small>${many(l.q, l.f)}</p>` : ''}
      <div class="tl-mine" data-key="mine">${l ? row(l.mine, l.f, `Your dice: ${l.mine.join(', ')}`) : row(m.dice, 0, `Your dice: ${m.dice.join(', ')}`)}</div>`,
      'tl-board',
    )}
    ${l && live ? `<div class="tl-new" data-key="new"><small>Your new dice</small>${row(m.dice, 0, `Your new dice: ${m.dice.join(', ')}`)}</div>` : ''}
    ${words(
      [
        ['You', `${m.total} dice`],
        ['Them', `${m.their_total} dice`],
      ],
      t?.note ||
        called ||
        (live
          ? m.my_turn
            ? b
              ? 'Raise it, or call them a liar.'
              : 'Your bid opens the round.'
            : `Waiting for ${m.with_name}.`
          : Social.state(m)),
    )}
    ${controls(buttons, 'tl-go')}
    ${rules('Bids count every die on the table, yours and theirs. Ones are wild.')}`;
}

export function useTableGames() {
  Object.assign(GAME_VIEWS, {
    'tavern-coinFlip': coin,
    'tavern-multiplier': multiplier,
    'tavern-roulette': roulette,
    'tavern-blackjack': soloBlackjack,
    'tavern-h2h-blackjack': friendBlackjack,
    'tavern-h2h-liars': liars,
  });
}
