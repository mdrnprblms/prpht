/* Beta only: six quick head-to-head games, listed in the Mini Games menu. You each play in your own time.
   The server deals, rolls, scores and pays (quick_*); this only shows it. Loaded after minis.js. */
function useQuickGames({ rpc, refresh }) {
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
  const pounds = p => money(p / 100);
  const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUIT = ['♠', '♥', '♦', '♣'],
    SUIT_NAME = ['spades', 'hearts', 'diamonds', 'clubs'];
  const HANDS = ['', 'High card', 'Pair', 'Flush', 'Run', 'Running flush', 'Prial'];
  const open = g => g.status === 'invited' || g.status === 'active';
  const myMove = g => (g.status === 'invited' && !g.challenger) || (g.status === 'active' && g.my_turn);

  let games = [],
    box = null,
    view = null; // view: { game } the lobby, or { id } one game
  let stake = 100,
    picks = new Set(),
    busy = false,
    note = '',
    painted = '',
    seen = null;
  let timer = 0,
    react = { phase: 'idle', at: 0 },
    askedHere = {};

  /* ---- Pieces ---- */
  const card = (c, i, pick) => {
    const rank = RANK[c % 13],
      suit = Math.floor(c / 13),
      red = suit === 1 || suit === 2;
    const inner = `<b>${rank}</b><span>${SUIT[suit]}</span>`,
      label = `${rank} of ${SUIT_NAME[suit]}`;
    return pick
      ? `<button class="qg-card ${red ? 'red' : ''}" data-pick="${i}" aria-pressed="${picks.has(i)}" aria-label="${label}">${inner}</button>`
      : `<span class="qg-card ${red ? 'red' : ''}" role="img" aria-label="${label}">${inner}</span>`;
  };
  const die = (n, i, pick) =>
    pick
      ? `<button class="die" data-pick="${i}" aria-pressed="${picks.has(i)}" aria-label="Die showing ${n}">${dieSVG(n)}</button>`
      : `<span class="die" role="img" aria-label="${n}">${dieSVG(n)}</span>`;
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
  const status = g =>
    g.status === 'invited'
      ? g.challenger
        ? `Waiting for ${g.with_name} to accept`
        : `${g.with_name} has challenged you`
      : g.status === 'active'
        ? g.my_turn
          ? 'Your turn'
          : `Waiting for ${g.with_name}`
        : g.status === 'settled'
          ? g.result === 'won'
            ? `You won ${money((g.stake * 2) / 100)}`
            : g.result === 'lost'
              ? `${g.with_name} won`
              : 'A tie. Stakes returned'
          : { declined: 'Declined', cancelled: 'Called off', expired: 'Time ran out' }[g.status];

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
                  `<div class="qg-line">${avatar(f.name, 36)}<b>${esc(f.name)}</b><button class="gb" data-challenge="${f.id}" ${busy ? 'disabled' : ''}>Challenge · ${pounds(stake)}</button></div>`,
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
            ? t.cards.map((c, i) => card(c, i)).join('')
            : '';
    return `<p class="qg-sub">${pounds(g.stake)} each · winner takes ${money((g.stake * 2) / 100)}</p>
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
    const typed = box.querySelector('input')?.value;
    box.querySelector('.qg-title').textContent = LIST[g ? g.game : view.game].title;
    box.querySelector('[data-q="back"]').textContent = g ? '‹ Back' : 'Done';
    box.querySelector('.qg-body').innerHTML =
      (g ? match(g) : lobby(view.game)) + (note ? `<p class="fault" role="alert">${esc(note)}</p>` : '');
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
  const say = e =>
    /insufficient/.test(e.message)
      ? 'Not enough balance for that stake'
      : e instanceof TypeError
        ? 'No connection. Try again.'
        : cap(e.message);
  async function send(fn, args) {
    try {
      return await rpc(fn, args);
    } catch (e) {
      if (!(e instanceof TypeError)) throw e;
      await sleep(800);
      return rpc(fn, args);
    } // same key or step, so nothing happens twice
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
    const next = await rpc('quick_list');
    const due = next.games.filter(myMove).map(g => g.id);
    if (seen) {
      const fresh = next.games.find(g => myMove(g) && !seen.includes(g.id));
      if (fresh && fresh.id !== view?.id)
        toast(`${LIST[fresh.game].title}: ${fresh.with_name} is waiting on you. Open Mini Games.`);
      if (games.some(g => open(g) && next.games.some(n => n.id === g.id && !open(n)))) await settled();
    }
    seen = due;
    games = next.games;
    paint();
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
      react = { phase: 'wait', id: view.id };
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
  function close() {
    clearInterval(timer);
    calm();
    box?.remove();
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
      box = document.createElement('div');
      box.className = 'ov qg';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML =
        '<div class="qg-head"><button data-q="back">Done</button><b class="qg-title"></b><span class="js-bal"></span></div><div class="qg-body"></div>';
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
        if (d.q === 'back') return view.id != null ? show({ game: view.game }) : close();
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
      document.querySelector('#sheets').parentElement.appendChild(box);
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
            `<button data-quick="${id}">${g.icon}<b>${g.title}</b><small>${g.line}</small><i hidden></i></button>`,
        )
        .join(''),
  );
  menu.appendChild(all); // scrolling through the house games stays last
  menu.addEventListener('click', e => {
    const id = e.target.closest('[data-quick]')?.dataset.quick;
    if (id) show({ game: id });
  });
  function badge() {
    for (const b of menu.querySelectorAll('[data-quick]')) {
      const n = games.filter(g => g.game === b.dataset.quick && myMove(g)).length,
        i = b.querySelector('i');
      i.hidden = !n;
      i.textContent = n;
      i.setAttribute('aria-label', `${n} waiting on you`);
    }
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });
  const poll = () => {
    if (!document.hidden) update().catch(() => {});
  };
  setInterval(poll, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    poll();
  });
  poll();

  const style = document.createElement('style');
  style.textContent = `
    .mm .qg-label{grid-column:1/-1;margin:6px 2px -2px;font-size:.7647rem;font-weight:700;color:var(--label2)}
    .mm>button[data-quick]:has(+.mm-all){grid-column:auto}
    .mm{padding-bottom:calc(var(--bar-h) + 16px)}.mm svg{flex:none}
    .mm button[data-quick]{position:relative}
    .mm button[data-quick] i{position:absolute;top:8px;right:8px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--accent);color:var(--on-accent);font-style:normal;font-size:.6471rem;font-weight:900;display:grid;place-items:center}
    .mm button[data-quick] i[hidden]{display:none}
    .qg{z-index:40;display:flex;flex-direction:column;background:var(--sys-bg,var(--bg));color:var(--label);padding-top:var(--safe-top);padding-bottom:var(--safe-bot)}
    .qg-head{display:grid;grid-template-columns:minmax(max-content,1fr) minmax(0,auto) minmax(max-content,1fr);gap:6px;align-items:center;padding:4px 16px}
    .qg-head button{justify-self:start;min-height:44px;min-width:44px;color:var(--brand-text);font-weight:700}
    .qg-head span{justify-self:end;font-weight:900}
    .qg-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding:4px 16px 16px}
    .qg-body>*{flex:none;margin:0}
    .qg-rules{font-size:.7647rem;line-height:1.45;text-align:center}
    .qg-sub{font-size:.7059rem;color:var(--label2);text-align:center}
    .qg-h{margin-top:8px;font-size:.6471rem;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--label2)}
    .qg-stakes{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .qg-head b{min-width:0;text-align:center;font-size:.8235rem;line-height:1.25}
    .qg-stakes button{min-height:44px;text-align:center;font-size:min(1rem,4.4vw);border-radius:12px;background:rgba(var(--p),.06);font-weight:900}
    .qg-stakes button[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}
    .qg-line{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 12px;border-radius:14px;background:rgba(var(--p),.06);text-align:left;color:var(--label)}
    .qg-line b{flex:1;min-width:0;font-size:.8235rem}.qg-line small{display:block;font-weight:400;font-size:.6471rem;color:var(--label2)}
    .qg-line em{font-style:normal;font-weight:900;font-size:.7647rem;color:var(--brand-text)}
    .qg-line.due{box-shadow:inset 0 0 0 2px var(--accent)}
    .qg-score{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;text-align:center}
    .qg-score div{padding:10px 6px;border-radius:14px;background:rgba(var(--p),.06)}
    .qg-score div.lit{background:var(--accent);color:var(--on-accent)}
    .qg-score small{display:block;font-size:.6471rem;font-weight:700;text-transform:uppercase;letter-spacing:1px}
    .qg-score b{font-size:.9412rem}.qg-score>span{color:var(--label2);font-weight:900}
    .qg-verdict{text-align:center;font-weight:900;font-size:.9412rem}
    .qg-row{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}
    .qg-row .die{width:64px;height:64px}
    .qg-card{display:flex;flex-direction:column;align-items:center;justify-content:center;width:64px;height:92px;border-radius:10px;background:#fff;color:#1b1b1b;border:2px solid #d8d8cc;font-size:1.2941rem;line-height:1.1}
    .qg-card.red{color:#c22f2f}.qg-card span{font-size:1.5rem}
    .qg-card[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent);transform:translateY(-6px)}
    .qg-big{text-align:center;font-size:1.5rem;font-weight:900;color:var(--brand-text)}
    .qg-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.qg-two>:only-child{grid-column:1/-1}
    .qg-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;width:100%;max-width:320px;align-self:center;padding:8px;border-radius:18px;background:var(--accent)}
    .qg-tile{aspect-ratio:1;display:grid;place-items:center;border-radius:10px;background:var(--cell);font-weight:900;font-size:1.2rem;color:var(--brand-text)}
    .qg-tile.safe{background:#e8f0c4;color:#3E5210}.qg-tile.bomb{background:#2b2b2b;color:#fff}.qg-tile.hit{background:#c22f2f}
    .qg-tile svg{width:60%;height:60%}
    .qg-q{text-align:center;font-weight:900;font-size:1.1765rem;line-height:1.35}
    .qg-guess{display:flex;gap:8px}
    .qg-guess input{flex:1;min-width:0;min-height:48px;padding:0 14px;border-radius:14px;border:2px solid var(--accent);background:var(--cell);color:var(--label);font:inherit;font-size:1.0588rem;text-align:center}
    .qg-guess .gbtn{flex:none;width:auto;margin:0;padding:0 16px;min-height:48px}
    .qg-pad{min-height:240px;border-radius:24px;background:rgba(var(--p),.06);border:3px solid var(--accent);color:var(--label);font-weight:900;font-size:1.2941rem;text-align:center;touch-action:none;user-select:none;-webkit-user-select:none}
    .qg-pad.wait{background:#2b2b2b;border-color:#2b2b2b;color:#fff}
    .qg-pad.go{background:var(--accent);color:var(--on-accent);font-size:2.2rem}
    .qg-time{padding:6px 10px;border-radius:99px;background:rgba(var(--p),.06);font-size:.7059rem;font-weight:700}`;
  document.head.appendChild(style);
  return {
    open: id => show({ game: id }),
    solo: id => {
      show({ game: id });
      solo(id, stake);
    },
    list: LIST,
  };
}
