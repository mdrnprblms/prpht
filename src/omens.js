/* Beta only: Omens, a live game for two to four friends. Two of the four cards on the table will fall. Each round you are
   shown one of them, show everyone a card, then choose in secret; the last player with a candle lit takes the pot.
   The server deals, keeps the secrets, times each stage and pays (omens_*). While the game is open this asks it about once
   a second how things stand, and plays out the reveal when it comes. */
import { BRAND } from './brand.js';
import { money } from './rules.js';
import { API } from './api.js';
import { addActions } from './hooks.js';
import { S } from './state.js';
import { $, esc, reduceMotion, svg } from './helpers.js';
import { ask, toast } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { morph } from './pager.js';
import { renderBalances } from './pages.js';
import { H2H } from './games.js';
import { GameWindow } from './window.js';
import { News } from './news.js';
import { Social } from './server-social.js';
import { finale, firstWatch } from './finale.js';

const DECK = {
  hierophant: 'The Hierophant',
  temperance: 'Temperance',
  wheel: 'Wheel of Fortune',
  tower: 'The Tower',
  moon: 'The Moon',
  magician: 'The Magician',
  fool: 'The Fool',
};
const LIVES = 2,
  STAKES = [50, 100, 200, 500],
  MOST = 3, // friends in one game
  ASK = 1000,
  ICON = svg(
    '<rect x="3.500" y="5" width="10" height="15" rx="2" transform="rotate(-10 8.500 12.500)"/><path d="M14.500 5.500 18 6a2 2 0 0 1 1.700 2.300l-1.500 9.500a2 2 0 0 1-2.300 1.700l-1-.200"/><path d="m8.500 9.500 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
    1.8,
  );
const CANDLE =
  '<svg viewBox="0 0 14 24" aria-hidden="true"><path class="flame" d="M7 0c4 5 4 9 0 10-4-1-4-5 0-10z"/><path class="wax" d="M3 12h8v12H3z"/></svg>';

/* Pence, as short as it goes: 50p, £4, £2.50 */
const pounds = p => (p < 100 ? `${p}p` : p % 100 ? money(p / 100) : `£${p / 100}`);
const list = names => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function useOmens({ rpc, refresh }) {
  let games = [], // what omens_list last said
    known = null; // id -> status, to notice what has changed
  let win = null,
    box = null,
    id = null, // the game on screen, or null for the front page
    g = null; // that game, as the server last described it
  let stake = BRAND.stake,
    asked = new Set(),
    key = null, // one for each new game, so asking twice makes one
    busy = false,
    note = '';
  let sent = 0, // goes up with each request about the game: an answer to an older one is dropped
    timer = 0,
    queue = Promise.resolve();
  let stage = '', // "round stage" as drawn
    played = 0, // the last round whose reveal has been shown
    show = 0, // goes up to stop a reveal that is playing
    notes = {}, // player id -> what it says under their name
    lit = {}, // player id -> candles as drawn, which wait for the reveal
    spot = null; // player -> the card their piece is on

  const say = e => API.why(e, 'Not enough balance for that stake');
  const name = p => (p.mine ? 'You' : p.name);
  const card = c => DECK[g.cards[c]];
  const mine = () => g.players.find(p => p.mine);

  /* ---- Talking to the server ---- */
  /* Everything about the open game goes through here. Returns null if something newer has been asked since. */
  async function hear(fn, args) {
    const turn = ++sent,
      at = id,
      next = await rpc(fn, args);
    if (turn !== sent || at !== id || !box) return null;
    note = '';
    take(next);
    return next;
  }
  function poll() {
    clearTimeout(timer);
    if (!box || id == null) return;
    if (g && g.status !== 'lobby' && g.status !== 'playing') return;
    // straight after a stage runs out, otherwise about once a second
    const until = g?.status === 'playing' ? g.ends - performance.now() : Infinity;
    const gap = until > 0 && until < ASK ? until + 120 : g?.status === 'lobby' ? 2 * ASK : ASK;
    timer = setTimeout(async () => {
      if (!document.hidden)
        try {
          await hear('omens_view', { p_id: id });
        } catch (e) {
          if (box && id != null && e instanceof TypeError) ((note = 'No connection. Trying again.'), paint());
        }
      poll();
    }, gap);
  }
  /* Taps go one after another, so the last one is the one that counts. */
  function move(c, ready = false) {
    const args = { p_id: id, p_round: g.round, p_stage: g.stage, p_card: c, p_ready: ready };
    sent++;
    queue = queue
      .then(() => (id === args.p_id ? hear('omens_move', args) : null))
      .catch(e => {
        note = say(e);
        paint();
      })
      .then(poll);
  }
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
  async function settled() {
    await refresh().catch(() => {});
    renderBalances();
    if (box) $('.js-bal', box).textContent = money(S.balance);
  }

  /* What the server says about the open game. */
  function take(next) {
    const before = g;
    g = { ...next, ends: performance.now() + next.left * 1000 };
    if (before?.status !== g.status && (g.status === 'playing' || before)) settled();
    if (g.status === 'playing' && g.stage !== 'reveal') {
      show++;
      for (const p of g.players) lit[p.id] = p.lives;
    }
    paint();
    if (g.last && played !== g.last.round) reveal(g.last);
    else if (g.status === 'settled' && !g.last) end();
  }

  /* ---- The front page, and waiting for everyone ---- */
  const btn = (what, label, cls = 'primary', off = false) =>
    `<button class="gbtn ${cls}" data-om="${what}" ${busy || off ? 'disabled' : ''}>${label}</button>`;
  const fault = () => (note ? `<p class="fault" role="alert">${esc(note)}</p>` : '');
  const where = x =>
    x.status === 'lobby'
      ? x.state === 'invited'
        ? `${esc(x.host)} has invited you`
        : 'Waiting to start'
      : x.status === 'playing'
        ? x.lives
          ? 'Playing now'
          : 'You’re out. Still going'
        : x.won
          ? 'You won'
          : `${esc(x.winner || 'Deleted player')} won`;
  function front() {
    const friends = H2H.friends();
    return `<div class="om-fan" aria-hidden="true"><i class="om-hierophant"></i><i class="om-fool"></i><i class="om-temperance"></i></div>
      <p class="om-lead">Four cards. Two will fall. Don’t be standing on one.</p>
      ${games.length ? `<h3>Your games</h3><div class="om-list">${games.map(x => `<button data-om="open" data-id="${x.id}" class="${x.state === 'invited' ? 'due' : ''}"><b>${x.others.length ? esc(list(x.others)) : 'Nobody in yet'}<small>${where(x)}</small></b><em>${pounds(x.stake)}</em></button>`).join('')}</div>` : ''}
      <ul class="om-rules">
        <li><b>Your vision.</b> You secretly see one of the two cards that will fall.</li>
        <li><b>Show a card.</b> Everyone sees it. Tell the truth, or don’t.</li>
        <li><b>Choose in secret.</b> Two players on one card brings it down too.</li>
        <li><b>Two candles each.</b> Lose one when you fall. Last one lit wins.</li>
      </ul>
      <h3>Who’s playing?</h3>
      ${friends.length ? `<div class="om-who">${friends.map(f => `<button data-om="who" data-id="${f.id}" aria-pressed="${asked.has(f.id)}" ${!asked.has(f.id) && asked.size >= MOST ? 'disabled' : ''}>${avatar(f.name, 36)}<span>${esc(f.name)}</span></button>`).join('')}</div>` : '<p>Add a friend on the Friends page first, then you can play them here.</p>'}
      <h3>Stake each</h3>
      <div class="om-stakes">${STAKES.map(n => `<button data-om="stake" data-n="${n}" aria-pressed="${n === stake}">${pounds(n)}</button>`).join('')}</div>
      ${fault()}
      ${btn('create', asked.size ? `Invite ${many(asked.size, 'friend')}` : 'Pick up to three friends', 'primary', !asked.size)}
      <p class="om-small">You all play at the same time. Winner takes the pot. Pretend money.</p>`;
  }
  function lobby() {
    const ins = g.players.filter(p => p.state === 'in'),
      invited = g.state === 'invited';
    return `<h2>${invited ? `${esc(g.host)} wants you to play` : 'Waiting for your friends'}</h2>
      <p>${pounds(g.stake)} each. Winner takes the pot. Nothing is taken until the game starts.</p>
      <div class="om-list">${g.players
        .filter(p => p.state !== 'left')
        .map(
          p => `<div>${avatar(name(p), 36)}<b>${esc(name(p))}</b><em>${p.state === 'in' ? 'In' : 'Invited'}</em></div>`,
        )
        .join('')}</div>
      ${fault()}
      ${invited ? btn('join', `Join for ${pounds(g.stake)}`) + btn('decline', 'Not this time', 'secondary') : ''}
      ${!invited && g.hosting && g.waiting && ins.length > 1 ? btn('start', `Start with ${ins.length} players`) : ''}
      ${!invited ? btn('decline', g.hosting ? 'Call it off' : 'Leave', 'secondary') : ''}
      <p class="om-small">${invited ? 'It’s live, so join when you can play.' : 'It starts by itself once everyone has answered.'}</p>`;
  }
  const over = () =>
    `<h2>This game was called off</h2><p>Any stakes have been returned.</p>${btn('home', 'Back to Omens')}`;

  /* ---- The table ---- */
  const TABLE = `<ul class="om-players"></ul>
    <div class="om-stage"><div class="om-cards">${[0, 1, 2, 3].map(i => `<button class="om-card" data-om="card" data-c="${i}"><span class="turn"><span class="face"></span><span class="back"></span></span></button>`).join('')}</div><div class="om-pieces" aria-hidden="true"></div></div>
    <div class="om-foot"><div class="om-bar"><i></i></div><h2 aria-live="polite"></h2><p></p><button class="gbtn primary" data-om="ready"></button></div>`;
  const cards = () => [...box.querySelectorAll('.om-card')];
  const words = (head, more = '') => {
    $('.om-foot h2', box).textContent = head;
    $('.om-foot p', box).textContent = more;
  };
  const button = (text, on = true) => {
    const b = $('.om-foot .gbtn', box);
    b.textContent = text;
    b.disabled = !on;
  };
  const tag = (c, text, cls = '') => {
    const el = cards()[c];
    $('.tag', el)?.remove();
    if (text) el.insertAdjacentHTML('beforeend', `<span class="tag ${cls}">${text}</span>`);
    el.setAttribute('aria-label', card(c) + (text ? `, ${text.toLowerCase()}` : ''));
  };
  const mark = c =>
    cards().forEach((el, i) => {
      el.classList.toggle('mine', i === c);
      el.setAttribute('aria-pressed', String(i === c));
    });
  const people = () =>
    morph(
      $('.om-players', box),
      g.players
        .map(
          (p, i) =>
            `<li class="${lit[p.id] ? '' : 'out'} seat${i}" data-key="${p.id}"><span class="ring">${avatar(name(p), 26)}</span><span class="lights" role="img" aria-label="${lit[p.id]} of ${LIVES} candles lit">${Array.from({ length: LIVES }, (_, n) => `<i class="${n < lit[p.id] ? '' : 'spent'}">${CANDLE}</i>`).join('')}</span><b>${esc(name(p))}</b><small>${notes[p.id] || (lit[p.id] ? '&nbsp;' : 'Out')}</small></li>`,
        )
        .join(''),
    );
  /* Puts each piece on its card. */
  function place(on) {
    spot = on;
    const stageBox = $('.om-stage', box).getBoundingClientRect(),
      piles = [[], [], [], []];
    for (const [i, p] of g.players.entries()) {
      const el = $(`.om-pieces .seat${i}`, box),
        c = on(p);
      if (c != null) piles[c].push(el);
      else el.classList.add('gone');
    }
    const all = cards();
    piles.forEach((pile, c) => {
      const r = all[c].getBoundingClientRect(),
        gap = Math.min(36, (r.width - 42) / Math.max(1, pile.length - 1));
      pile.forEach((el, i) => {
        const x = r.left - stageBox.left + r.width / 2 - 20 + (i - (pile.length - 1) / 2) * gap,
          y = r.top - stageBox.top + r.height * 0.66 - 20;
        el.style.transform = `translate(${x}px,${y}px)`;
        el.classList.remove('gone');
      });
    });
  }
  const seats = new ResizeObserver(() => box && spot && $('.om-stage', box) && place(spot));
  function setTable() {
    $('.om-body', box).innerHTML = TABLE;
    box.classList.add('playing');
    cards().forEach((el, i) => $('.face', el).classList.add('om-' + g.cards[i]));
    $('.om-pieces', box).innerHTML = g.players
      .map((p, i) => `<span class="gone seat${i}">${avatar(name(p), 34)}</span>`)
      .join('');
    seats.disconnect();
    seats.observe($('.om-stage', box));
    stage = '';
  }
  function bar() {
    const el = $('.om-bar i', box);
    for (const a of el.getAnimations()) a.cancel();
    const left = Math.max(0, g.ends - performance.now());
    if (left)
      el.animate(
        [
          { transform: `scaleX(${Math.min(1, left / (g.round === 1 && g.stage === 'show' ? 20000 : 12000))})` },
          { transform: 'scaleX(0)' },
        ],
        { duration: left, fill: 'both' },
      );
  }
  function table() {
    if (!$('.om-stage', box)) setTable();
    const me = mine(),
      playing = g.lives > 0,
      fresh = stage !== `${g.round} ${g.stage}`;
    stage = `${g.round} ${g.stage}`;
    win.head(`Round ${g.round} · ${pounds(g.pot)} pot`, true);
    $('[data-gw]', box).textContent = 'Leave';
    if (g.stage === 'reveal') return;
    if (fresh) {
      cards().forEach((el, i) => {
        el.classList.remove('fallen', 'shake');
        tag(i);
      });
      bar();
      if (playing) tag(g.vision, 'Will fall');
    }
    const showing = g.stage === 'show';
    cards().forEach(el => (el.disabled = !playing || g.ready));
    notes = {};
    for (const p of g.players)
      if (p.lives) notes[p.id] = showing ? (p.shown == null ? 'Thinking' : 'Showing') : p.ready ? 'Chosen' : 'Choosing';
    people();
    place(p => (p.lives ? p.shown : null));
    mark(playing ? (showing ? me.shown : (g.pick ?? me.shown)) : -1);
    if (!playing)
      words(
        showing ? 'They’re showing their cards' : 'They’re choosing in secret',
        'You’re out. You can stay and watch.',
      );
    else if (showing)
      words('Show a card', `Your vision: ${card(g.vision)} falls. So will one other. Everyone can see what you show.`);
    else words('Now choose in secret', 'Stay where you are or move. Nobody sees this until the cards fall.');
    if (note) $('.om-foot p', box).textContent = note;
    button(
      !playing ? 'Watching' : g.ready ? 'Waiting for the others' : showing ? 'Done' : 'Lock it in',
      playing && !g.ready && (showing ? me.shown : (g.pick ?? me.shown)) != null,
    );
  }

  /* ---- The reveal: who bluffed, the two cards, then any that were too crowded ---- */
  const wait = ms => new Promise(done => setTimeout(done, ms));
  async function reveal(last) {
    const turn = ++show,
      at = id,
      stopped = () => turn !== show || at !== id || !box;
    played = last.round;
    const was = last.picks,
      of = p => was[p.id],
      up = g.players.filter(of),
      fell = up.filter(p => last.fell.includes(p.id)),
      out = up.filter(p => last.out.includes(p.id)),
      me = mine();
    if (!$('.om-stage', box)) setTable();
    for (const p of g.players) lit[p.id] ??= p.lives + (of(p) && !last.spared && last.fell.includes(p.id) ? 1 : 0);
    cards().forEach((el, i) => {
      el.disabled = true;
      el.classList.remove('fallen', 'shake');
      tag(i);
    });
    bar();
    const lied = up.filter(p => of(p).shown != null && of(p).shown !== of(p).pick);
    notes = Object.fromEntries(
      up.map(p => [p.id, of(p).shown == null ? 'Said nothing' : lied.includes(p) ? 'Bluffed' : 'Honest']),
    );
    people();
    mark(of(me) ? of(me).pick : -1);
    place(p => of(p)?.pick ?? null);
    words(
      !lied.length
        ? 'Nobody bluffed'
        : lied.length === up.length
          ? 'Everyone bluffed'
          : `${list(lied.map(name))} bluffed`,
    );
    button('Revealing', false);
    await wait(1700);

    const down = new Set();
    const drop = async (which, why) => {
      for (const c of which) cards()[c].classList.add('shake');
      await wait(reduceMotion ? 50 : 520);
      if (stopped()) return;
      for (const c of which) {
        down.add(c);
        cards()[c].classList.remove('shake');
        cards()[c].classList.add('fallen');
        tag(c, why, 'why');
      }
      place(p => (of(p) && !down.has(of(p).pick) ? of(p).pick : null));
    };
    if (stopped()) return;
    await drop(last.doomed, 'Foretold');
    if (stopped()) return;
    words('The two cards fall', `${card(last.doomed[0])} and ${card(last.doomed[1])}.`);
    await wait(1500);
    if (stopped()) return;
    if (last.crowded.length) {
      await drop(last.crowded, 'Too crowded');
      if (stopped()) return;
      words('Too crowded', `${list(last.crowded.map(card))} couldn’t hold them.`);
      await wait(1500);
      if (stopped()) return;
    }

    for (const p of g.players) lit[p.id] = p.lives;
    people();
    const others = fell.filter(p => p !== me && !p.mine).map(p => p.name),
      left = out.filter(p => !p.mine).map(p => p.name),
      gone = left.length ? `${list(left)} ${left.length > 1 ? 'are' : 'is'} out.` : '';
    if (out.some(p => p.mine))
      words('You’re out', fell.some(p => p.mine) ? 'Your last candle has gone.' : 'You missed two rounds in a row.');
    else if (last.spared) words('Everyone fell', `So nobody loses a candle. ${gone}`);
    else if (fell.some(p => p.mine))
      words(
        'You lose a candle',
        others.length ? `So ${others.length > 1 ? 'do' : 'does'} ${list(others)}.` : 'One left.',
      );
    else if (!fell.length) words('Nobody fell', gone || 'Every candle is still lit.');
    else
      words(
        of(me) ? 'You’re safe' : `${list(others)} fell`,
        gone || `${list(others)} ${others.length > 1 ? 'lose' : 'loses'} a candle.`,
      );
    if (g.status === 'settled') {
      await wait(2200);
      if (!stopped()) end();
    } else if (g.status === 'playing') button(g.lives ? 'Next round' : 'Watching', g.lives > 0 && !g.ready);
    else paint();
  }

  function end() {
    if ($('.om-end', box)) return;
    if (!$('.om-stage', box)) setTable();
    for (const p of g.players) lit[p.id] = p.lives;
    const w = g.players.find(p => p.id === g.winner),
      won = !!w?.mine,
      most = Math.max(...g.players.map(p => p.bluffs || 0));
    win.head('Omens', true);
    notes = {};
    people();
    $('.om-foot', box).outerHTML =
      `<div class="om-end"><h2>${won ? `You win ${pounds(g.pot)}` : `${esc(w?.name || 'Deleted player')} wins`}</h2>
      <ul>${[...g.players]
        .sort((a, b) => b.lives - a.lives || (b.bluffs || 0) - (a.bluffs || 0))
        .map(
          p =>
            `<li>${avatar(name(p), 32)}<b>${esc(name(p))}</b><span>${p.bluffs ? many(p.bluffs, 'bluff') : 'No bluffs'}${most && p.bluffs === most ? ', the most' : ''}</span></li>`,
        )
        .join('')}</ul>${btn('again', 'Play again')}</div>`;
    if (firstWatch('omens', g.id))
      finale({ result: won ? 'won' : 'lost', stake: g.stake / 100, returns: won ? g.pot / 100 : 0 });
    settled();
  }

  /* ---- The window ---- */
  function paint() {
    badge();
    if (!box) return;
    if (id != null && g && (g.status === 'playing' || g.status === 'settled')) {
      if (g.status === 'playing') table();
      return;
    }
    if (box.classList.contains('playing')) {
      box.classList.remove('playing');
      $('.om-body', box).innerHTML = '';
      spot = null;
    }
    win.head('Omens', id != null);
    morph(
      $('.om-body', box),
      `<div class="om-page">${id == null ? front() : !g ? `<p role="status">${note ? esc(note) : 'Loading…'}</p>` : g.status === 'lobby' && g.state !== 'left' ? lobby() : over()}</div>`,
    );
  }
  function go(to) {
    clearTimeout(timer);
    sent++;
    show++;
    Object.assign(lit, Object.fromEntries(Object.keys(lit).map(k => [k, undefined])));
    id = to;
    g = null;
    played = 0;
    note = '';
    if (box) {
      box.classList.remove('playing');
      $('.om-body', box).innerHTML = '';
      $('.om-body', box).scrollTop = 0;
      spot = null;
    }
    if (!box) {
      win = GameWindow.open({
        cls: 'om',
        title: 'Omens',
        game: 'omens',
        body: '<div class="om-body"></div>',
        back: leave,
        closed() {
          clearTimeout(timer);
          seats.disconnect();
          show++;
          sent++;
          box = win = id = g = spot = null;
          badge();
        },
      });
      box = win.el;
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-om]');
        if (b && !b.disabled) TAPS[b.dataset.om](b.dataset);
      });
    }
    paint();
    if (id != null)
      hear('omens_view', { p_id: id })
        .catch(e => {
          note = say(e);
          paint();
        })
        .then(poll);
  }
  async function leave() {
    if (id == null) return win.close();
    if (g?.status === 'playing' && g.lives) {
      const at = id;
      if (
        !(await ask({
          title: 'Leave this game?',
          text: `You give up your ${pounds(g.stake)} and the others play on.`,
          action: 'Leave',
          cancel: 'Stay',
          destructive: true,
        }))
      )
        return;
      try {
        await API.sure('omens_leave', { p_id: at });
      } catch (e) {
        toast(say(e));
      }
      settled();
      update();
    }
    if (box) go(null);
  }

  const answer = yes =>
    act(async () => {
      await hear('omens_answer', { p_id: id, p_yes: yes });
      await update();
      if (!yes) go(null);
      else poll();
    });
  const TAPS = {
    open: d => go(+d.id),
    home: () => go(null),
    again() {
      asked = new Set(g.players.filter(p => !p.mine && H2H.friends().some(f => f.id === p.id)).map(p => p.id));
      stake = g.stake;
      go(null);
      if (asked.size) TAPS.create();
    },
    who(d) {
      if (!asked.delete(d.id)) asked.add(d.id);
      key = null;
      paint();
    },
    stake(d) {
      stake = +d.n;
      key = null;
      paint();
    },
    create: () =>
      act(async () => {
        key ||= crypto.randomUUID();
        const made = await API.sure('omens_create', { p_friends: [...asked], p_stake: stake, p_key: key });
        key = null;
        asked.clear();
        await update();
        go(made);
      }),
    join: () => answer(true),
    decline: () => answer(false),
    start: () => act(async () => (await hear('omens_start', { p_id: id }), poll())),
    card(d) {
      const c = +d.c;
      if (g.stage === 'show') mine().shown = c;
      else g.pick = c;
      table();
      move(c);
    },
    ready() {
      if (g.stage === 'reveal') button('Waiting for the others', false);
      const c = g.stage === 'show' ? mine().shown : g.stage === 'pick' ? (g.pick ?? mine().shown) : null;
      g.ready = true;
      if (g.stage !== 'reveal') table();
      move(c, true);
    },
  };

  /* ---- In the Mini Games menu, on the Friends page, and when one starts ---- */
  const menu = $('.mm');
  $('.mm-all', menu).insertAdjacentHTML(
    'beforebegin',
    `<button class="mm-omens" data-act="omens.open">${ICON}<b>Omens</b><small>Live, for two to four friends</small><i hidden></i></button>`,
  );
  addActions('omens', {
    open: () => go(null),
    view: d => go(+d.id),
  });
  const waiting = x => (x.status === 'lobby' && x.state === 'invited') || (x.status === 'playing' && x.lives > 0);
  Social.others.push({
    act: 'omens',
    chat: false,
    // in the words every other game uses
    list: () =>
      games
        .filter(x => x.status === 'lobby' || x.status === 'playing')
        .map(x => ({
          id: x.id,
          status: x.status === 'lobby' ? 'invited' : 'active',
          challenger: x.state !== 'invited',
          my_turn: x.lives > 0,
          with: null,
          with_name: x.hosting ? list(x.others) || 'your friends' : x.host,
          stake: x.stake,
          deadline: new Date(+new Date(x.at) + 30 * 60000).toISOString(),
        })),
    title: () => 'Omens',
    icon: () => ICON,
  });
  function badge() {
    const n = games.filter(waiting).length,
      i = $('.mm-omens i', menu);
    i.hidden = !n;
    i.textContent = String(n);
    i.setAttribute('aria-label', `${n} waiting on you`);
  }
  const offer = (text, to) =>
    toast(text, 8000, null, () => {
      Social.clearWay();
      go(to);
    });
  function heard(next) {
    if (known)
      for (const x of next) {
        const was = known.get(x.id);
        if (x.id === id || was === x.status) continue;
        if (x.status === 'lobby' && x.state === 'invited')
          offer(`Omens: ${x.host} wants you to play. Tap to join.`, x.id);
        else if (x.status === 'playing' && x.lives) offer('Omens: your game has started. Tap to play.', x.id);
      }
    if (games.some(x => x.status === 'playing' && next.find(n => n.id === x.id)?.status !== 'playing')) settled();
    known = new Map(next.map(x => [x.id, x.status]));
    games = next;
    badge();
    if (id == null) paint();
    Social.othersChanged();
  }
  const update = async () => heard((await rpc('omens_list')) || []);
  // a game about to start is worth hearing about quickly
  News.part('omens_list', { every: () => (games.some(x => x.status === 'lobby') ? 4000 : 8000), take: heard });
  update().catch(() => {});
}
