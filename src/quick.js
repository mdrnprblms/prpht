/* Beta only: six quick head-to-head games, listed in the Mini Games menu. You each play in your own time.
   The server deals, rolls, scores and pays (quick_*); this only shows it. */
import { BRAND } from './brand.js';
import { money, pounds } from './rules.js';
import { API } from './api.js';
import { addActions } from './hooks.js';
import { S } from './state.js';
import { esc } from './helpers.js';
import { toast } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { renderBalances } from './pages.js';
import { H2H, dieSVG } from './games.js';
import { Challenge } from './challenges.js';
import { GameWindow } from './window.js';
import { News } from './news.js';
import { Social } from './server-social.js';
import { whoLink } from './who.js';
import { finale, firstWatch, watchedBefore } from './finale.js';
import { atTable, dress, friend, undress } from './tavern.js';
import { woodDie } from './tavern-art.js';

export function useQuickGames({ rpc, refresh }) {
  const svg = d =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  // the only ones where no way of playing beats the house; the rest are for friends
  const SOLO = ['hilo', 'dice', 'mines'];
  const LIST = {
    hilo: {
      title: 'Higher or Lower',
      line: 'Longest streak wins',
      icon: svg('<path d="M8 19V5M4.5 8.5 8 5l3.5 3.5M16 5v14M12.5 15.5 16 19l3.5-3.5"/>'),
      rules:
        'Call whether the next card is higher or lower. Aces are high and the same rank counts as right. You both get the same deck.',
    },
    dice: {
      title: 'Dice Duel',
      line: 'Three dice, one re-roll',
      icon: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.5h.01M12 12h.01M15.5 15.5h.01"/>'),
      rules:
        'Roll three dice, then keep them or re-roll any you like, once. Highest total wins, and three of a kind beats any total.',
    },
    brag: {
      title: 'Three-Card Brag',
      line: 'Stick or swap once',
      icon: svg(
        '<rect x="3" y="6" width="9" height="13" rx="2" transform="rotate(-12 7.500 12.500)"/><rect x="8" y="4" width="9" height="13" rx="2"/><rect x="13" y="6" width="9" height="13" rx="2" transform="rotate(12 17.500 12.500)"/>',
      ),
      rules:
        'Three cards each from one deck. Stick, or swap any of them once. Prial beats running flush, then run, flush, pair and high card.',
    },
    mines: {
      title: 'Mines',
      line: 'Stop before you hit one',
      icon: svg('<circle cx="11" cy="14" r="7"/><path d="m16 9 2-2M18 3v2M21 6h-2M8.500 12a3 3 0 0 1 2.500-1.500"/>'),
      rules:
        'Five mines are hidden in 25 tiles, in the same places for both of you. Stop to keep your count. Hit a mine and you score nothing.',
    },
    closest: {
      title: 'Closest Call',
      line: 'Guess the number',
      icon: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
      rules: 'One question with a number for an answer, the same for both of you. 30 seconds. Nearest wins.',
    },
    react: {
      title: 'Reaction Duel',
      line: 'Best of your reflexes',
      icon: svg('<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>'),
      rules:
        'Tap the moment the panel turns green. Five goes; the fastest average wins. Tapping early counts as a full second.',
    },
  };
  const STAKES = [50, 100, 200, 500];
  const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUIT = ['♠', '♥', '♦', '♣'],
    SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
  const HANDS = ['', 'High card', 'Pair', 'Flush', 'Run', 'Running flush', 'Prial'];
  const { open, waitingOnMe: myMove, status } = Challenge;

  let games = [],
    win = null,
    box = null,
    view = null; // view: { game } the lobby, or { id } one game
  let stake = BRAND.stake,
    picks = new Set(),
    busy = false,
    note = '',
    painted = '',
    seen = null;
  let turnAt = 0; // when the first of their cards is turned over
  let timer = 0,
    /** @type {{ phase: string, at: number, id?: any, timer?: any }} */
    react = { phase: 'idle', at: 0 },
    askedHere = {};

  /* ---- What is new since the last time a game was drawn ---- */
  const laid = new Map(); // game id -> its cards as last shown
  let fresh = new Map(), // card -> how long it waits to be dealt
    ending = false; // this drawing is the first of how it ended
  const dealing = c => fresh.get(c) ?? null;
  function look(g) {
    fresh = new Map();
    const cards = g?.state?.cards;
    if (cards) {
      const had = laid.get(g.id) || [];
      for (const c of cards.slice(-4)) if (!had.includes(c)) fresh.set(c, fresh.size * 160);
      laid.set(g.id, cards);
    }
    ending = !!g && g.status === 'settled' && firstWatch('quick', g.id);
    // the result waits for the cards that decide it
    const mine = fresh.size ? (fresh.size - 1) * 160 + 650 : 300;
    return { mine, all: mine + (g?.game === 'brag' && g.their_state ? 1650 : 300) };
  }

  /* ---- Pieces ---- */
  /* `wait` is how long before it is dealt; null for a card already on the table. */
  const card = (c, i, pick, wait = dealing(c)) => {
    const rank = RANK[c % 13],
      suit = Math.floor(c / 13),
      red = suit === 1 || suit === 2;
    const inner = `<b>${rank}</b><span>${SUIT[suit]}</span>`,
      label = `${rank} of ${SUIT_NAME[suit]}`,
      come = wait == null ? '' : `style="--d:${wait}ms"`,
      cls = `qg-card ${red ? 'red' : ''} ${come && 'in'}`;
    return pick
      ? `<button class="${cls}" ${come} data-pick="${i}" aria-pressed="${picks.has(i)}" aria-label="${label}">${inner}</button>`
      : `<span class="${cls}" ${come} role="img" aria-label="${label}">${inner}</span>`;
  };
  const pips = n => (atTable() ? woodDie(n) : dieSVG(n));
  const die = (n, i, pick) =>
    pick
      ? `<button class="die" data-pick="${i}" aria-pressed="${picks.has(i)}" aria-label="Die showing ${n}">${pips(n)}</button>`
      : `<span class="die" role="img" aria-label="${n}">${pips(n)}</span>`;
  const gbtn = (act, label, cls = 'primary', off = busy) =>
    `<button class="gbtn ${cls}" data-q="${act}" ${off ? 'disabled' : ''}>${label}</button>`;

  function scoreText(game, score, state) {
    if (score == null) return '—';
    const n = Number(score);
    if (game === 'hilo') return `${n} in a row`;
    if (game === 'dice') return n > 100 ? `Three ${n - 100}s` : `${n}`;
    if (game === 'brag') return HANDS[Math.floor(n / 1e6)];
    if (game === 'mines') return state?.hit != null ? 'Hit a mine' : `${n} safe`;
    if (game === 'closest')
      return n <= -1e9 ? 'No answer' : n === 0 ? 'Spot on' : `Out by ${(-n).toLocaleString('en-GB')}`;
    return `${Math.round(-n)} ms`;
  }

  /* ---- The boards: what you can do on your turn, and what you did ---- */
  const BOARDS = {
    hilo(g, s, mine) {
      const last = s.cards[s.cards.length - 1];
      return `<div class="qg-row">${s.cards
        .slice(-4)
        .map((c, i) => card(c, i))
        .join('')}</div>
        <p class="qg-big">${s.streak} in a row</p>${s.out ? '<p class="qg-sub">That one ended it.</p>' : ''}
        ${
          mine
            ? `<div class="qg-two">${gbtn('higher', 'Higher ↑')}${gbtn('lower', 'Lower ↓', 'secondary')}</div>
          <p class="qg-sub">Is the next card higher or lower than the ${RANK[last % 13]}?</p>`
            : ''
        }`;
    },
    dice(g, s, mine) {
      return `<div class="qg-row">${s.dice.map((n, i) => die(n, i, mine)).join('')}</div>
        ${
          mine
            ? `<p class="qg-sub">Tap the dice you want to roll again.</p>
          <div class="qg-two">${gbtn('keep', 'Keep these', 'secondary')}${gbtn('roll', `Roll ${picks.size || ''} again`, 'primary', busy || !picks.size)}</div>`
            : ''
        }`;
    },
    brag(g, s, mine) {
      return `<div class="qg-row">${s.cards.map((c, i) => card(c, i, mine)).join('')}</div>
        ${
          mine
            ? `<p class="qg-sub">Tap the cards you want to swap.</p>
          <div class="qg-two">${gbtn('stick', 'Stick', 'secondary')}${gbtn('swap', `Swap ${picks.size || ''}`, 'primary', busy || !picks.size)}</div>`
            : ''
        }`;
    },
    mines(g, s, mine) {
      const cell = i => {
        const safe = s.open.includes(i),
          bomb = s.mines?.includes(i);
        return `<button class="qg-tile ${safe ? 'safe' : bomb ? 'bomb' : ''} ${s.hit === i ? 'hit' : ''}" data-cell="${i}" ${!mine || safe || busy ? 'disabled' : ''}
          aria-label="Tile ${i + 1}${safe ? ', safe' : bomb ? ', mine' : ''}">${safe ? '✓' : bomb ? LIST.mines.icon : ''}</button>`;
      };
      return `<div class="qg-grid">${Array.from({ length: 25 }, (_, i) => cell(i)).join('')}</div>
        ${mine ? gbtn('stop', s.open.length ? `Stop and keep ${s.open.length}` : 'Open a tile first', 'primary', busy || !s.open.length) : ''}`;
    },
    closest(g, s, mine) {
      return `<p class="qg-q">${esc(s.question)}</p>
        ${
          mine
            ? `<p class="qg-big" data-clock></p>
          <form class="qg-guess"><input name="guess" inputmode="numeric" pattern="[0-9]*" maxlength="9" placeholder="Your number" autocomplete="off" aria-label="Your guess">
          <button class="gbtn primary" ${busy ? 'disabled' : ''}>Lock it in</button></form>`
            : `<p class="qg-big">${s.guess != null ? Number(s.guess).toLocaleString('en-GB') : 'No answer'}</p>
             ${s.answer != null ? `<p class="qg-sub">The answer: <b>${Number(s.answer).toLocaleString('en-GB')}</b></p>` : '<p class="qg-sub">The answer shows when you have both played.</p>'}`
        }`;
    },
    react(g, s, mine) {
      const n = s.times.length;
      return `${mine ? `<button class="qg-pad ${react.phase}" data-pad>${react.phase === 'wait' ? 'Wait for green…' : react.phase === 'go' ? 'Tap!' : `Tap to start go ${n + 1} of 5`}</button>` : ''}
        <div class="qg-row">${s.times.map(t => `<span class="qg-time">${t >= 1000 ? 'Early' : t + ' ms'}</span>`).join('')}</div>`;
    },
  };

  function lobby(id) {
    const g = LIST[id],
      mine = games.filter(x => x.game === id).slice(0, 8),
      friends = H2H.friends();
    return `<p class="qg-rules">${g.rules}</p>
      <p class="qg-h">Stake each</p>
      <div class="qg-stakes">${STAKES.map(p => `<button data-stake="${p}" aria-pressed="${stake === p}">${pounds(p)}</button>`).join('')}</div>
      ${SOLO.includes(id) ? gbtn('solo', `Play the computer · ${pounds(stake)}`) : ''}
      <p class="qg-h">Challenge a friend</p>
      ${
        friends.length
          ? friends
              .map(
                f =>
                  `<div class="qg-line">${whoLink(f.id, `${avatar(f.name, 36)}<b>${esc(f.name)}</b>`, f.name)}<button class="gb" data-challenge="${f.id}" ${busy ? 'disabled' : ''}>Challenge · ${pounds(stake)}</button></div>`,
              )
              .join('')
          : '<p class="qg-sub">Add a friend on the Friends page first.</p>'
      }
      ${mine.length ? '<p class="qg-h">Your games</p>' + mine.map(x => `<button class="qg-line ${myMove(x) ? 'due' : ''}" data-open="${x.id}">${avatar(x.with_name, 36)}<b>${esc(x.with_name)}<small>${esc(status(x))}</small></b><em>${pounds(x.stake)}</em></button>`).join('') : ''}
      <p class="qg-sub">Winner takes both stakes. A tie returns them. You each have 24 hours. Pretend money.</p>`;
  }

  function match(g) {
    const over = !open(g),
      mine = g.status === 'active' && g.my_turn,
      s = g.state;
    const side = (name, text, lit) =>
      `<div class="${lit ? 'lit' : ''}"><small>${esc(name)}</small><b>${text}</b></div>`;
    const theirs = over ? scoreText(g.game, g.their_score, g.their_state) : g.their_done ? 'Played' : '—';
    let body = '';
    if (g.status === 'invited')
      body = `<p class="qg-sub">Stakes are taken when the challenge is accepted.</p><div class="qg-two">${
        g.challenger
          ? gbtn('cancel', 'Call it off', 'secondary')
          : gbtn('accept', `Accept · ${pounds(g.stake)}`) + gbtn('decline', 'Decline', 'secondary')
      }</div>`;
    else if (s) body = BOARDS[g.game](g, s, mine);
    else if (mine) body = `<p class="qg-rules">${LIST[g.game].rules}</p>${gbtn('start', 'Start my turn')}`;
    // what they did, once it is over
    const t = g.their_state;
    const reveal =
      !over || !t
        ? ''
        : g.game === 'dice'
          ? t.dice.map((n, i) => die(n, i)).join('')
          : g.game === 'brag'
            ? t.cards.map((c, i) => card(c, i, false, ending ? turnAt + i * 500 : null)).join('')
            : '';
    return `<p class="qg-sub">${pounds(g.stake)} each · winner takes ${pounds(g.stake * 2)}</p>
      <div class="qg-score">${side('You', scoreText(g.game, g.score, s), g.result === 'won')}<span>v</span>${side(g.with_name, theirs, g.result === 'lost')}</div>
      <p class="qg-verdict ${g.result === 'won' ? 'good' : g.result === 'lost' ? 'bad' : ''}" role="status">${esc(status(g))}</p>
      ${body}
      ${reveal ? `<p class="qg-h">${esc(g.with_name)} had</p><div class="qg-row">${reveal}</div>` : ''}
      ${over && g.solo ? (SOLO.includes(g.game) ? gbtn('again', `Play again · ${pounds(g.stake)}`) : '') : over && H2H.friends().some(f => f.id === g.with) ? gbtn('rematch', `Rematch · ${pounds(g.stake)}`, 'secondary') : ''}`;
  }

  function paint(force) {
    if (!box || !view) return badge();
    const g = view.id != null ? games.find(x => x.id === view.id) : null;
    if (view.id != null && !g) {
      view = { game: view.game };
      return paint(true);
    }
    const sig = JSON.stringify([
      view,
      g || games.filter(x => x.game === view.game),
      stake,
      [...picks],
      busy,
      note,
      react.phase,
      H2H.friends().map(f => f.id),
    ]);
    if (!force && sig === painted) return badge(); // nothing new, so typing and animations are left alone
    painted = sig;
    const { mine, all } = look(g);
    turnAt = mine;
    const typed = box.querySelector('input')?.value;
    win.head(LIST[g ? g.game : view.game].title, !!g);
    box.querySelector('.qg-body').innerHTML =
      (g ? match(g) : lobby(view.game)) + (note ? `<p class="fault" role="alert">${esc(note)}</p>` : '');
    const body = box.querySelector('.qg-body');
    dress(box, {
      body,
      who: g ? (g.solo ? { name: 'The House' } : friend(g)) : null,
      changed: () => paint(true),
    });
    body.classList.toggle('late', ending);
    body.style.setProperty('--late', `${all}ms`);
    if (ending)
      setTimeout(() => {
        if (box && view?.id === g.id)
          finale({ result: g.result, stake: g.stake / 100, returns: g.result === 'won' ? (g.stake * 2) / 100 : 0 });
      }, all);
    box.querySelector('.js-bal').textContent = money(S.balance);
    const input = box.querySelector('input');
    if (input && typed) input.value = typed;
    clock(g);
    badge();
  }

  /* ---- Closest Call's 30 seconds ---- */
  function clock(g) {
    clearInterval(timer);
    if (!g || g.game !== 'closest' || !g.my_turn || g.status !== 'active' || !g.state) return;
    const from = (askedHere[g.id] ??= Math.min(Date.now(), g.state.asked * 1000));
    const tick = () => {
      const el = box?.querySelector('[data-clock]');
      if (!el) return clearInterval(timer);
      const gone = (Date.now() - from) / 1000;
      el.textContent = gone < 30 ? `${Math.ceil(30 - gone)}s` : 'Time’s up';
      if (busy || gone < 30) return;
      const typed = box.querySelector('input').value.replace(/\D/g, '');
      // whatever is typed goes in; with nothing typed, wait until the server will call it late
      if (typed) play('guess', +typed);
      else if (gone > 41) play('guess', 0);
    };
    timer = setInterval(tick, 250);
    tick();
  }

  /* ---- Talking to the server ---- */
  const say = e => API.why(e, 'Not enough balance for that stake');
  const send = API.sure;
  async function act(work) {
    if (busy) return;
    busy = true;
    note = '';
    paint();
    try {
      await work();
    } catch (e) {
      note = say(e);
    }
    busy = false;
    paint();
  }
  const current = () => games.find(x => x.id === view?.id);
  async function play(action, value = null) {
    const g = current();
    if (!g) return;
    await act(async () => {
      const v = await send('quick_play', {
        p_id: g.id,
        p_action: action,
        p_value: value,
        p_picks: action === 'roll' || action === 'swap' ? [...picks].sort() : null,
        p_step: g.step,
      });
      games = games.map(x => (x.id === v.id ? v : x));
      picks.clear();
      if (v.status !== 'active') await settled();
    });
  }
  async function settled() {
    await refresh();
    renderBalances();
  }
  async function update() {
    await take(await rpc('quick_list'));
  }
  async function take(next) {
    watchedBefore(
      'quick',
      next.games.filter(g => g.status === 'settled').map(g => g.id),
    );
    const due = next.games.filter(myMove).map(g => g.id);
    if (seen) {
      const fresh = next.games.find(g => myMove(g) && !seen.includes(g.id));
      if (fresh && fresh.id !== view?.id)
        toast(`${LIST[fresh.game].title}: ${fresh.with_name} is waiting on you.`, 6000, null, () => {
          Social.clearWay();
          show({ id: fresh.id, game: fresh.game });
        });
      if (games.some(g => open(g) && next.games.some(n => n.id === g.id && !open(n)))) await settled();
    }
    seen = due;
    games = next.games;
    paint();
    Social.othersChanged();
  }
  const challenge = (friend, game, amount) =>
    act(async () => {
      const id = await send('quick_challenge', {
        p_user: friend,
        p_game: game,
        p_stake: amount,
        p_key: crypto.randomUUID(),
      });
      await update();
      view = { id, game };
    });
  const solo = (game, amount) =>
    act(async () => {
      const id = await send('solo_start', { p_game: game, p_stake: amount, p_key: crypto.randomUUID() });
      view = { id, game };
      picks.clear();
      await update();
      await settled();
    });
  const respond = yes =>
    act(async () => {
      await send('quick_respond', { p_id: view.id, p_accept: yes });
      await update();
      await settled();
    });

  /* ---- Reaction Duel ---- */
  function pad() {
    if (busy) return;
    if (react.phase === 'idle') {
      react = { phase: 'wait', at: 0, id: view.id };
      paint();
      react.timer = setTimeout(
        () => {
          react.phase = 'go';
          paint();
          react.at = performance.now();
        },
        1500 + Math.random() * 2500,
      );
      return;
    }
    const ms =
      react.phase === 'go' && react.at ? Math.min(3000, Math.max(100, Math.round(performance.now() - react.at))) : 1000;
    calm();
    play('tap', ms);
  }
  function calm() {
    clearTimeout(react.timer);
    react = { phase: 'idle', at: 0 };
  }

  /* ---- The screen ---- */
  function closed() {
    clearInterval(timer);
    calm();
    undress(box);
    box = null;
    view = null;
    badge();
  }
  function show(next) {
    view = next;
    picks.clear();
    note = '';
    calm();
    painted = '';
    if (!box) {
      win = GameWindow.open({
        cls: 'qg',
        title: LIST[view.game].title,
        game: view.game,
        body: '<div class="qg-body"></div>',
        closed,
        back: () => (view.id != null ? show({ game: view.game }) : win.close()),
      });
      box = win.el;
      // the pad reacts on touch down, not on release
      box.addEventListener('pointerdown', e => {
        if (e.target.closest('[data-pad]')) {
          e.preventDefault();
          pad();
        }
      });
      box.addEventListener('keydown', e => {
        if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('[data-pad]')) {
          e.preventDefault();
          if (!e.repeat) pad();
        }
      });
      box.addEventListener('submit', e => {
        e.preventDefault();
        const typed = e.target.elements.guess.value.replace(/\D/g, '');
        if (typed) play('guess', +typed);
      });
      box.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || b.disabled || b.dataset.pad != null) return;
        const d = b.dataset;
        if (d.stake) {
          stake = +d.stake;
          return paint();
        }
        if (d.challenge) return challenge(d.challenge, view.game, stake);
        if (d.open) return show({ id: +d.open, game: view.game });
        if (d.pick) {
          const i = +d.pick;
          if (!picks.delete(i)) picks.add(i);
          return paint();
        }
        if (d.cell) return play('open', +d.cell);
        if (d.q === 'accept' || d.q === 'decline') return respond(d.q === 'accept');
        if (d.q === 'cancel')
          return act(async () => {
            await send('quick_cancel', { p_id: view.id });
            await update();
          });
        if (d.q === 'rematch') {
          const g = current();
          return challenge(g.with, g.game, g.stake);
        }
        if (d.q === 'solo') return solo(view.game, stake);
        if (d.q === 'again') {
          const g = current();
          return solo(g.game, g.stake);
        }
        if (d.q) return play(d.q);
      });
    }
    paint(true);
    update().catch(e => {
      note = say(e);
      paint();
    });
  }

  /* ---- In the Mini Games menu ---- */
  const menu = document.querySelector('.mm'),
    all = menu.querySelector('.mm-all');
  menu.insertAdjacentHTML(
    'beforeend',
    '<p class="qg-label">Head to head · pick your stake</p>' +
      Object.entries(LIST)
        .map(
          ([id, g]) =>
            `<button data-act="quick.open" data-v="${id}">${g.icon}<b>${g.title}</b><small>${g.line}</small><i hidden></i></button>`,
        )
        .join(''),
  );
  menu.appendChild(all); // scrolling through the house games stays last
  addActions('quick', {
    open: d => show({ game: d.v }),
    view: d => {
      const g = games.find(x => x.id === +d.id);
      if (g) show({ id: g.id, game: g.game });
    },
  });
  // the server writes these challenges into the chat itself
  Social.others.push({
    act: 'quick',
    chat: false,
    list: () => games,
    title: g => LIST[g.game].title,
    icon: g => LIST[g.game].icon,
  });
  function badge() {
    for (const b of menu.querySelectorAll('[data-act="quick.open"]')) {
      const n = games.filter(g => g.game === b.dataset.v && myMove(g)).length,
        i = b.querySelector('i');
      i.hidden = !n;
      i.textContent = String(n);
      i.setAttribute('aria-label', `${n} waiting on you`);
    }
  }
  News.part('quick_list', { every: () => 16000, take, after: () => paint() });
  update().catch(() => {});

  return {
    open: id => show({ game: id }),
    solo: id => {
      show({ game: id });
      solo(id, stake);
    },
    list: LIST,
  };
}
