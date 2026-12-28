/* Messages show the moment they are sent. Each waits here until the server's own copy of it arrives,
   and one that fails stays, to be tried again with the same key so it can never be sent twice. */
const Outbox = (() => {
  let list = [],
    queue = Promise.resolve();
  const top = msgs => msgs.reduce((n, m) => Math.max(n, +m.id || 0), 0);
  function go(o) {
    o.failed = false;
    o.draw();
    queue = queue
      .then(() => o.send(o.key))
      .then(async () => {
        await o.reload().catch(() => {});
        list = list.filter(x => x !== o);
      })
      .catch(e => {
        o.failed = true;
        if (!(e instanceof TypeError)) o.oops(e);
      }) // no connection: the message itself says so
      .then(() => o.draw());
  }
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-out]'),
      o = b && list.find(x => x.key === b.dataset.key);
    if (!o) return;
    if (b.dataset.out === 'again') go(o);
    else {
      list = list.filter(x => x !== o);
      o.draw();
    }
  });
  return {
    waiting: () => list.length > 0,
    add(place, text, msgs, how) {
      const o = { place, text, after: top(msgs), key: crypto.randomUUID(), ...how };
      list.push(o);
      go(o);
    },
    /* The ones the server has not shown yet, drawn as bubbles. */
    html(place, msgs) {
      const seen = new Set();
      return list
        .filter(o => o.place === place)
        .map(o => {
          const twin = msgs.find(m => m.mine && +m.id > o.after && m.body === o.text && !seen.has(m.id));
          if (twin) {
            seen.add(twin.id);
            return '';
          }
          return `<div class="bub me ${o.failed ? '' : 'going'}" data-key="o${o.key}"><div class="tcol"><div class="tb" style="background:#A6BE47d9">${esc(o.text)}</div>${
            o.failed
              ? `<small class="ts unsent" role="alert">Not sent <button data-out="again" data-key="${o.key}">Try again</button><button data-out="drop" data-key="${o.key}">Delete</button></small>`
              : '<small class="ts">Sending…</small>'
          }</div></div>`;
        })
        .join('');
    },
  };
})();
window.Outbox = Outbox;

/* Beta only: real friends, chat and head to head in place of the demo's made-up ones.
   It reuses the demo's screens, replacing the functions that fed them. */
function useServerSocial(rpc, refresh) {
  let box = { friends: [], incoming: [], outgoing: [], blocked: [], matches: [] };
  let chat = { id: null, msgs: [] },
    seen = null,
    painted = '';
  const say = e => fault(e instanceof TypeError ? 'No connection. Try again.' : cap(e.message));
  let addError = '';
  const friend = id => box.friends.find(f => f.id === id);
  const match = id => box.matches.find(m => m.id === id);
  const title = m => GAMES[m.game].title;
  const open = m => m.status === 'invited' || m.status === 'active';
  const myMove = m => (m.status === 'invited' && !m.challenger) || (m.status === 'active' && m.my_turn);
  // length: points (Farkle) or hands won (Blackjack), 0 being a single round. Stake is chosen separately.
  const TARGETS = {
    farkle: [0, ...Array.from({ length: 19 }, (_, i) => 1000 + i * 500)],
    blackjack: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    liars: [0, 1],
  };
  const lengthName = (game, t) =>
    game === 'liars'
      ? t
        ? 'Lose all five'
        : 'One round'
      : t
        ? `${game === 'farkle' ? 'To' : 'First to'} ${t.toLocaleString('en-GB')}`
        : game === 'farkle'
          ? 'One turn'
          : 'One hand';
  const length = m => lengthName(m.game, m.target);
  const fill = (v, min, max) => `--v:${((v - min) / (max - min)) * 100}%`; // the coloured part of a slider
  const pot = stake => `${money(stake / 100)} each · winner takes ${money((stake * 2) / 100)}`;
  const count = n => n.toLocaleString('en-GB');
  function lastText(m) {
    const l = m.last;
    if (!l) return '';
    if (m.game === 'farkle')
      return `${l.mine ? 'You' : m.with_name} ${l.points ? `banked ${count(l.points)}` : 'farkled'}`;
    const n = h => h.score || 'bust';
    return `Last hand: you ${n(l.mine)}, ${m.with_name} ${n(l.theirs)}. ${l.result === 'won' ? 'Yours' : l.result === 'lost' ? 'Theirs' : 'Tie'}`;
  }
  const timeLeft = m => {
    const h = (new Date(m.deadline) - Date.now()) / 36e5;
    return h >= 1 ? `${Math.floor(h)}h left` : `${Math.max(1, Math.ceil(h * 60))}m left`;
  };
  const face = (name, size) => avatar(name, size);
  const clock = iso =>
    new Date(iso).toLocaleString(
      'en-GB',
      new Date(iso).toDateString() === new Date().toDateString()
        ? { hour: '2-digit', minute: '2-digit' }
        : { day: 'numeric', month: 'short' },
    );
  const state = m =>
    m.status === 'invited'
      ? m.challenger
        ? `Waiting for ${m.with_name} to accept`
        : 'Waiting for your answer'
      : m.status === 'active'
        ? m.my_turn
          ? `Your turn · ${timeLeft(m)}`
          : `Waiting for ${m.with_name}`
        : m.status === 'settled'
          ? m.result === 'won'
            ? `You won ${money((m.stake * 2) / 100)}`
            : m.result === 'lost'
              ? `${m.with_name} won`
              : 'Tie. Stakes returned'
          : { declined: 'Declined', cancelled: 'Cancelled', expired: 'Time ran out. No one lost anything' }[m.status];

  FRIEND_BETS.length = 0;
  S.convos = []; // the made-up friends go
  $('#fr-feed').style.display = 'none';
  Object.assign($('#fr-msgs').style, { flex: '1', height: 'auto', minHeight: '0' });
  $('#p3').style.paddingTop = 'var(--safe-top)';

  /* ---- Friends page ---- */
  const small = (act, id, label, cls = '') =>
    `<button class="gb ${cls}" data-soc="${act}" data-id="${id}">${label}</button>`;
  const person = (p, buttons) =>
    `<div class="convo" data-key="p${p.id}">${face(p.name, 36)}<div class="m"><b>${esc(p.name)}</b><span>@${esc(p.username)}</span></div>${buttons}</div>`;
  const head = t => `<div class="msg-h"><small>${t}</small></div>`;
  const lastLine_ = f =>
    f.last_at == null
      ? 'Say hello'
      : f.match_id
        ? 'Head to head challenge'
        : f.deleted
          ? 'Message deleted'
          : (f.mine ? 'You: ' : '') + f.body;
  renderFriends = function () {
    const waiting = box.matches.filter(m => open(m) && myMove(m));
    morph(
      $('#fr-msgs'),
      `<div class="fxhead" data-key="head"><button class="gb" data-soc="pick">+ Game</button><img class="logo" src="../logo.svg" alt="prpht"><div class="right">${balance()}${acctBtn()}</div></div>
      ${pushButton() ? `<div class="msg-h" data-key="push"><span>${pushButton()}</span></div>` : ''}
      ${typeof storiesHTML === 'function' ? storiesHTML() : ''}
      <form class="composer" data-soc-form="add" data-key="add"><input name="username" placeholder="Add a friend by username" autocapitalize="none" autocomplete="off" spellcheck="false" aria-label="Friend's username"><button type="submit" class="gb">Add</button></form>${addError ? `<p class="fault" role="alert" data-key="adderr">${esc(addError)}</p>` : ''}
      <div class="vscroll" data-key="list" style="flex:1"><div style="padding-bottom:var(--bar-h)">
        ${box.incoming.length ? head('REQUESTS') + box.incoming.map(p => person(p, small('accept', p.id, 'Accept') + small('decline', p.id, 'Decline'))).join('') : ''}
        ${waiting.length ? head('WAITING ON YOU') + waiting.map(m => `<div style="padding:4px 14px" data-key="w${m.id}"><button class="openm" data-soc="match" data-id="${m.id}"><i>${GI[m.game]}</i><span><b>${title(m)} · ${esc(m.with_name)}</b><small>${state(m)}</small></span><em>${m.status === 'invited' ? 'See' : 'Play'}</em></button></div>`).join('') : ''}
        ${typeof groupsHTML === 'function' ? groupsHTML() : ''}
        ${
          box.friends.length
            ? box.friends
                .map(
                  f => `<button class="convo" data-key="${f.id}" data-soc="thread" data-id="${f.id}">${face(f.name, 44)}<div class="m"><b>${esc(f.name)}</b><span>${esc(lastLine_(f))}</span></div>
          ${f.unread ? `<em class="unread">${f.unread}</em>` : `<small class="ter">${f.last_at ? clock(f.last_at) : ''}</small>`}${I.chevR}</button>`,
                )
                .join('')
            : `<p class="sec" style="padding:8px 14px;font-size:.7647rem">No friends yet. Add someone by their username. Yours is <b>@${esc(box.username || '')}</b>.</p>`
        }
        ${box.outgoing.length ? head('SENT') + box.outgoing.map(p => person(p, '<small class="ter">Waiting</small>')).join('') : ''}
        ${box.blocked.length ? head('BLOCKED') + box.blocked.map(p => person(p, small('unblock', p.id, 'Unblock'))).join('') : ''}
      </div></div>`,
    );
  };
  const bar = renderBar;
  renderBar = function () {
    bar();
    const n =
      box.incoming.length +
      box.friends.reduce((t, f) => t + f.unread, 0) +
      box.matches.filter(m => open(m) && myMove(m)).length;
    $('#bar [data-i="3"]')?.classList.toggle('has-news', n > 0);
  };

  /* ---- Chat ---- */
  function matchCard(msg) {
    const m = match(msg.match_id);
    if (!m) return `<div class="sysmsg"><span>An older challenge</span></div>`;
    const actions =
      m.status === 'invited' && !m.challenger
        ? small('yes', m.id, `Accept · ${money(m.stake / 100)}`) + small('no', m.id, 'Decline')
        : m.status === 'invited'
          ? small('cancel', m.id, 'Cancel')
          : small('match', m.id, m.status === 'active' && m.my_turn ? 'Play' : 'View');
    return `<div class="bub ${msg.mine ? 'me' : ''}" data-key="m${msg.id}"><div class="bb"><div class="h">${GI[m.game]}${title(m)} · ${length(m)} · ${money(m.stake / 100)} each</div><p>${esc(state(m))}</p><div class="f">${actions}</div></div></div>`;
  }
  renderThread = function () {
    const host = $('#thread-host'),
      f = S.thread && friend(S.thread);
    if (!f) {
      host.textContent = '';
      return;
    }
    const msgs = chat.id === f.id ? chat.msgs : [],
      going = Outbox.html(f.id, msgs),
      size = msgs.length + going.split('data-key="o').length - 1;
    const list = msgs
      .map(m =>
        m.match_id
          ? matchCard(m)
          : (m.sweep_id || m.party_id) && groupCard
            ? groupCard(m)
            : `<div class="bub ${m.mine ? 'me' : ''}" data-key="m${m.id}"><div class="tcol"><div class="tb" ${m.mine ? 'style="background:#A6BE47d9"' : ''} ${m.deleted ? '' : 'data-hold'}>${m.deleted ? '<i class="ter">Message deleted</i>' : esc(m.body)}</div><small class="ts">${clock(m.created_at)}${m.deleted ? '' : `<button class="dots" data-soc="more" data-id="${m.id}" aria-label="Message options">${I.dots}</button>`}</small></div></div>`,
      )
      .join('');
    const fresh = !$('.thread-v', host),
      old = $('[data-th]', host),
      grew = old && +old.dataset.n !== size;
    const draft = $('#msg-in')?.value;
    morph(
      host,
      `<div class="push thread-v"><div class="nav"><button class="nb l" data-act="back" aria-label="Back">${I.chevL}</button><h2>${face(f.name, 28)}${esc(f.name)}</h2><span></span></div>
      <div class="tgames" data-key="games"><div class="chips-row"><small>PLAY</small>${['blackjack', 'farkle', 'liars'].map(k => `<button class="friend" data-act="g" data-g="h2h" data-a="with" data-v="${f.id}|${k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
        <div class="chips-row"><small>RECORD</small><span class="sec" style="flex:1;font-size:.7059rem">${f.won} won · ${f.lost} lost · ${f.tied} tied</span>${small('report', f.id, 'Report')}${small('block', f.id, 'Block')}</div></div>
      <div class="sheet-body" data-key="msgs" data-th data-n="${size}" style="flex:1;padding:0"><div class="thread">${list}${going}</div></div>
      <form class="composer" id="composer" data-key="composer"><input id="msg-in" type="text" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message"><button type="submit" class="send" aria-label="Send">${I.up}</button></form></div>`,
    );
    if (draft) $('#msg-in').value = draft;
    const body = $('[data-th]', host);
    if (fresh || grew) body.scrollTop = body.scrollHeight;
  };
  async function loadThread() {
    const id = S.thread;
    if (!id || !friend(id)) return;
    const msgs = await rpc('thread', { p_with: id });
    if (S.thread !== id) return;
    chat = { id, msgs };
    renderThread();
  }
  openThread = function (id) {
    if (!friend(id)) return;
    if (S.sheet) closeSheet();
    S.thread = id;
    chat = { id, msgs: [] };
    renderThread();
    loadThread().then(update).catch(say);
  };
  sendMessage = async function () {
    const input = $('#msg-in'),
      text = input?.value.trim(),
      to = S.thread;
    if (!text || !to) return;
    input.value = '';
    Outbox.add(to, text, chat.id === to ? chat.msgs : [], {
      send: key => rpc('send_message', { p_to: to, p_body: text, p_key: key }),
      reload: loadThread,
      draw: () => {
        if (S.thread === to) renderThread();
      },
      oops: say,
    });
    input.focus();
  };

  /* ---- Head to head ---- */
  let dealt = null; // which match and step the board shows
  H2H.matches = [];
  H2H.friends = () => box.friends;
  H2H.pick = function (game) {
    if (!box.friends.length) {
      toast('Add a friend first.');
      return goPage(3);
    }
    this.picker = { game: game || 'farkle', target: 0, stake: 50 };
    renderOverlays();
  };
  H2H.with = function (v) {
    const [only, game] = v.split('|');
    this.picker = { game, target: 0, stake: 50, only };
    renderOverlays();
  };
  H2H.choose = function (game) {
    Object.assign(this.picker, { game, target: 0 });
    renderOverlays();
  };
  // sliders update the words beside them without redrawing, so a drag is never interrupted
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-pick]'),
      p = H2H.picker;
    if (!el || !p) return;
    el.style.cssText = fill(+el.value, +el.min, +el.max);
    if (el.dataset.pick === 'stake') {
      p.stake = +el.value;
      $('[data-out="stake"]').textContent = pot(p.stake);
    } else {
      p.target = TARGETS[p.game][+el.value];
      $('[data-out="target"]').textContent = lengthName(p.game, p.target);
    }
  });
  H2H.challenge = async function (id, what) {
    // a rematch names its terms; otherwise they are whatever the sliders show
    let [game, target, stake] = what.split(':');
    target ??= this.picker?.target ?? 0;
    stake ??= this.picker?.stake ?? 50;
    this.picker = null;
    renderOverlays();
    try {
      const terms = { p_user: id, p_key: crypto.randomUUID(), p_target: +target, p_stake: +stake };
      await (game === 'liars' ? rpc('liar_challenge', terms) : rpc('challenge', { ...terms, p_game: game }));
      toast(`${GAMES[game].title} challenge sent to ${friend(id).name}`);
      await update();
      await loadThread();
    } catch (e) {
      /insufficient/.test(e.message) ? fault('Not enough balance for that stake') : say(e);
    }
  };
  H2H.play = function (id) {
    this.openId = +id;
    dealt = null;
    deal(match(+id));
    renderAll();
  };
  H2H.close = function () {
    this.openId = null;
    dealt = null;
    renderAll();
  };

  const card = c => ({ rank: (c % 13) + 1, suit: SUITS[Math.floor(c / 13)] });
  /* Puts the server's version of the match on the board, unless it is already there. */
  function deal(m) {
    if (!m) return;
    const key = [m.id, m.step, m.status, m.score, m.my_turn].join();
    if (dealt === key) return;
    dealt = key;
    if (m.game === 'farkle') H2H.farkle = farkleBoard(m);
    else if (m.game === 'blackjack') H2H.blackjack = blackjackBoard(m);
  }
  H2H.put = v => {
    // a game in its own file hands back the new state
    box.matches = H2H.matches = box.matches.map(m => (m.id === v.id ? v : m));
    painted = '';
    renderOverlays();
    renderFriends();
    renderBar();
    if (v.status !== 'active')
      refresh()
        .then(renderBalances)
        .catch(() => {});
  };
  async function move(id, action, keep, step) {
    const v = await rpc('match_play', { p_id: id, p_action: action, p_keep: keep, p_step: step });
    box.matches = H2H.matches = box.matches.map(m => (m.id === id ? v : m));
    if (v.status !== 'active')
      refresh()
        .then(renderBalances)
        .catch(() => {});
    return v;
  }
  function blackjackBoard(m) {
    const b = new BlackjackGame(m.with_name, () => {});
    const show = v => {
      b.hands = v.cards
        ? [
            {
              id: 1,
              cards: v.cards.map(card),
              stake: 1,
              doubled: false,
              stood: v.score != null,
              low: b.hands[0]?.low ?? new Set(),
            },
          ]
        : [];
      b.dealer = (v.their_cards || []).map(card);
      b.hole = false;
      b.phase = !v.cards
        ? v.status === 'active'
          ? 'idle'
          : 'settled'
        : v.score == null && v.status === 'active'
          ? 'playerTurn'
          : 'settled';
    };
    let v = m;
    show(v);
    const act = async action => {
      if (b.busy) return;
      b.phase = 'dealing';
      b.note = null;
      gamesChanged();
      try {
        v = await move(v.id, action, null, v.step);
      } catch (e) {
        b.note = cap(e.message);
      }
      dealt = [v.id, v.step, v.status, v.score, v.my_turn].join();
      show(v);
      renderOverlays();
    };
    b.deal = () => act('start');
    b.hit = () => act('hit');
    b.stand = () => act('stand');
    return b;
  }
  function farkleBoard(m) {
    const f = new FarkleGame(() => {});
    let v = m;
    const show = () => {
      f.dice = (v.dice || []).map(n => ({ id: ++f.nextId, face: n }));
      f.selection = new Set();
      f.tumbling = false;
      f.setAside = v.score ?? v.set_aside ?? 0;
      f.points = v.score ?? 0;
      f.phase = !v.dice
        ? v.status === 'active'
          ? 'idle'
          : 'banked'
        : v.score == null && v.status === 'active'
          ? 'choosing'
          : v.score
            ? 'banked'
            : 'farkled';
    };
    show();
    const act = async (action, keep) => {
      f.note = null;
      f.tumbling = true;
      gamesChanged();
      try {
        v = await move(v.id, action, keep, v.step);
      } catch (e) {
        f.tumbling = false;
        f.note = cap(e.message);
        return gamesChanged();
      }
      dealt = [v.id, v.step, v.status, v.score, v.my_turn].join();
      if (action !== 'bank' && v.dice) {
        // tumble the new throw into place
        f.setAside = v.set_aside;
        f.stream = v.dice;
        f.drawn = 0;
        f.phase = 'choosing';
        await f.throwDice(v.dice.length);
      }
      if (v.score != null) show();
      renderOverlays();
    };
    const keep = () => [...f.selection].sort((a, b) => a - b);
    f.start = () => act('start', null);
    f.throwOn = () => f.canAct && act('keep', keep());
    f.bank = () => f.canAct && act('bank', keep());
    return f;
  }
  const farkleView_ = GAME_VIEWS['h2h-farkle']; // nothing is at stake per point here
  GAME_VIEWS['h2h-farkle'] = () =>
    farkleView_()
      .replace(/Bank £[\d.]+/, 'Bank')
      .replace(/<div class="worth">[^<]*<\/div>/, '');

  // the throw that ended a turn with nothing, so the player can see why
  const blankThrow = m =>
    !m.last.dice
      ? ''
      : `<div class="dice" role="img" aria-label="The throw that farkled: ${m.last.dice.join(', ')}. Nothing scored." style="margin:0 0 10px">${m.last.dice
          .map(n => `<span class="die dimmed">${dieSVG(n)}</span>`)
          .join('')}</div>`;
  matchHTML = function () {
    const m = H2H.open;
    if (!m) return '';
    const over = !open(m);
    const side = (name, score, av, lit) =>
      `<div class="side ${lit ? 'lit' : ''}">${av}<small>${esc(name.toUpperCase())}</small><b>${score}</b></div>`;
    const long = m.target > 0 && m.game !== 'liars',
      waiting = long && m.status === 'active' && !m.my_turn;
    const mine = m.game === 'liars' ? `${m.total} dice` : long ? count(m.total) : H2H.scoreText(m, m.score);
    const theirs =
      m.game === 'liars'
        ? `${m.their_total} dice`
        : long
          ? count(m.their_total)
          : over
            ? m.their_score == null
              ? '—'
              : H2H.scoreText(m, m.their_score)
            : m.their_done
              ? 'Played'
              : '—';
    const actions =
      m.status === 'invited' && !m.challenger
        ? small('yes', m.id, `Accept · ${money(m.stake / 100)}`) + small('no', m.id, 'Decline')
        : m.status === 'invited'
          ? small('cancel', m.id, 'Cancel challenge')
          : over && friend(m.with)
            ? `<button class="gb" data-act="challenge" data-who="${m.with}" data-v="${m.game}:${m.target}:${m.stake}">Rematch</button>`
            : '';
    return `<div class="ov match-ov" data-key="match-${m.id}" role="dialog" aria-modal="true" aria-label="${title(m)} against ${esc(m.with_name)}">
      <div class="mhead"><button data-act="g" data-g="h2h" data-a="close" data-v="" aria-label="Close match">${I.chevD}</button><div><b>${title(m)}</b><span>${length(m)} · ${money(m.stake / 100)} each · pot ${money((m.stake * 2) / 100)}</span></div></div>
      <div class="board2">${side('You', mine, face('You', 30), m.result === 'won')}<span class="v">v</span>${side(m.with_name, theirs, face(m.with_name, 30), m.result === 'lost')}</div>
      <div class="mverdict"><b class="${m.result === 'won' ? 'good' : m.result === 'lost' ? 'bad' : ''}">${esc(state(m))}</b></div>
      ${long && m.last ? `<p class="sec" style="text-align:center;font-size:.7647rem">${esc(lastText(m))}</p>${blankThrow(m)}` : ''}
      ${actions ? `<div style="display:flex;justify-content:center;gap:8px;padding-bottom:8px">${actions}</div>` : ''}<hr>
      <div class="mgame vscroll">${
        m.status === 'invited'
          ? '<p class="sec" style="text-align:center">Stakes are taken when the challenge is accepted. ' +
            (m.game === 'liars' ? 'Each bid then has 24 hours.' : 'Each of you then has 24 hours to play.') +
            '</p>'
          : waiting
            ? '<p class="sec" style="text-align:center">You get a turn once they have played. Whoever keeps the other waiting 24 hours forfeits.</p>'
            : `<div data-game="h2h-${m.game}" data-own></div>`
      }</div></div>`;
  };
  pickerHTML = function () {
    if (!H2H.picker) return '';
    const { game: g, only, target, stake } = H2H.picker;
    return `<div class="ov picker-ov" data-key="picker"><button class="ov-scrim" data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close"></button>
      <div class="ov-panel" role="dialog" aria-modal="true" aria-label="Play a friend">
        <div class="ov-h"><small>PLAY A FRIEND</small><button data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close">${I.x}</button></div>
        <div class="gpick">${['blackjack', 'farkle', 'liars'].map(k => `<button data-act="g" data-g="h2h" data-a="choose" data-v="${k}" aria-pressed="${g === k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
        <label class="slide"><span data-out="target">${lengthName(g, target)}</span><input type="range" data-pick="target" min="0" max="${TARGETS[g].length - 1}" step="1" value="${TARGETS[g].indexOf(target)}" style="${fill(TARGETS[g].indexOf(target), 0, TARGETS[g].length - 1)}" aria-label="Game length"></label>
        <label class="slide"><span data-out="stake">${pot(stake)}</span><input type="range" data-pick="stake" min="50" max="500" step="50" value="${stake}" style="${fill(stake, 50, 500)}" aria-label="Stake"></label><hr>
        <div class="flist">${box.friends
          .filter(f => !only || f.id === only)
          .map(
            f =>
              `<button data-act="challenge" data-who="${f.id}" data-v="${g}">${face(f.name, 36)}<b>${esc(f.name)}</b><span>Challenge</span></button>`,
          )
          .join('')}</div></div></div>`;
  };

  /* ---- Keeping up to date ---- */
  function announce(next) {
    const unread = next.friends.reduce((t, f) => t + f.unread, 0),
      requests = next.incoming.length;
    const turns = next.matches.filter(m => open(m) && myMove(m)).map(m => m.id);
    if (seen) {
      const from = next.friends.find(f => f.unread && f.id !== S.thread);
      if (turns.some(id => !seen.turns.includes(id))) toast('A head to head is waiting on you.');
      else if (requests > seen.requests) toast('You have a friend request.');
      else if (unread > seen.unread && from) toast(`New message from ${from.name}`);
    }
    seen = { unread, requests, turns };
  }
  async function update() {
    const next = await rpc('inbox');
    next.username = box.username;
    announce(next);
    box = next;
    H2H.matches = next.matches;
    const now = JSON.stringify(next) + Math.floor(Date.now() / 60000);
    if (now === painted) return; // nothing changed, leave the screen alone
    painted = now;
    if (S.thread && !friend(S.thread)) S.thread = null;
    if (H2H.open) deal(H2H.open);
    renderFriends();
    renderBar();
    renderThread();
    if (H2H.open || H2H.picker) renderOverlays();
  }
  let ticks = 0;
  setInterval(() => {
    if (
      document.hidden ||
      (H2H.open?.status === 'active' && H2H.open.score == null && (H2H.open.game !== 'liars' || H2H.open.my_turn))
    )
      return;
    ticks++;
    if (S.thread)
      loadThread()
        .then(update)
        .catch(() => {});
    else if (H2H.open || ticks % 2 === 0) update().catch(() => {});
  }, 4000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) update().catch(() => {});
  });

  /* ---- Notifications ---- */
  const PUSH_KEY = 'BL0k7zkyGELcyDIE3lEoWm07ckFKa1rjwkO4mVT5Uwb35RRYehgN5yMxtvdCdO4DCFftI7HwCCStQ7mvw8vWg28';
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let subscription = null;
  const pushButton = () =>
    canPush && !subscription ? '<button class="gb" data-soc="notify">Turn on notifications</button>' : '';
  const keyBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const b64 = buf =>
    btoa(String.fromCharCode(...new Uint8Array(buf)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  async function subscribe() {
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    subscription =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUSH_KEY) }));
    await rpc('push_subscribe', {
      p_endpoint: subscription.endpoint,
      p_p256dh: b64(subscription.getKey('p256dh')),
      p_auth: b64(subscription.getKey('auth')),
    });
    renderFriends();
  }
  if (canPush && Notification.permission === 'granted') subscribe().catch(() => {});

  /* ---- Actions ---- */
  const reason = () => ask(REPORT);
  const actions = {
    thread: id => openThread(id),
    match: id => H2H.play(id),
    pick: () => H2H.pick(),
    accept: id => rpc('friend_respond', { p_user: id, p_accept: true }),
    decline: id => rpc('friend_respond', { p_user: id, p_accept: false }),
    unblock: id => rpc('unblock_player', { p_user: id }),
    yes: id => rpc('match_respond', { p_id: +id, p_accept: true }).then(refresh),
    no: id => rpc('match_respond', { p_id: +id, p_accept: false }),
    cancel: id => rpc('match_cancel', { p_id: +id }),
    block: async id =>
      (await ask({
        title: `Block ${friend(id).name}?`,
        text: 'You stop being friends and any unfinished game is cancelled.',
        action: 'Block',
        destructive: true,
      })) && rpc('block_player', { p_user: id }),
    report: async id => {
      const why = await reason();
      if (why) {
        await rpc('report_player', { p_user: id, p_message: null, p_reason: why });
        toast('Reported');
      }
    },
    reportmsg: async id => {
      const why = await reason();
      if (why) {
        await rpc('report_player', { p_user: S.thread, p_message: +id, p_reason: why });
        toast('Reported');
      }
    },
    unsay: async id => {
      if (
        await ask({
          title: 'Delete this message?',
          text: 'It goes for both of you.',
          action: 'Delete',
          destructive: true,
        })
      ) {
        await rpc('delete_message', { p_id: +id });
        await loadThread();
      }
    },
    more: async id => {
      const m = chat.msgs.find(x => String(x.id) === id);
      if (m && (await messageMenu(m.body, m.mine))) await actions[m.mine ? 'unsay' : 'reportmsg'](id);
    },
    notify: async () => {
      if ((await Notification.requestPermission()) !== 'granted')
        return fault('Notifications are blocked in this browser.');
      await subscribe();
      toast('Notifications on');
    },
  };
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-soc]');
    if (!t || t.disabled) return;
    try {
      await actions[t.dataset.soc](t.dataset.id);
      if (!['thread', 'match', 'pick'].includes(t.dataset.soc)) {
        painted = '';
        await update();
        renderBalances();
      }
    } catch (err) {
      /insufficient/.test(err.message) ? fault('Not enough balance for that stake') : say(err);
    }
  });
  document.addEventListener('submit', async e => {
    if (e.target.dataset.socForm !== 'add') return;
    e.preventDefault();
    const input = e.target.elements.username,
      name = input.value.trim();
    if (!name) return;
    try {
      toast((await rpc('friend_request', { p_username: name })) === 'friends' ? 'You are now friends' : 'Request sent');
      input.value = '';
      addError = '';
      await update();
      renderFriends();
    } catch (err) {
      addError = err instanceof TypeError ? 'No connection. Try again.' : cap(err.message);
      renderFriends();
    }
  });

  return {
    start: async username => {
      box.username = username;
      renderAll();
      await update();
      renderAll();
    },
    catchUp: () => update(),
    async signOut() {
      if (subscription) {
        await rpc('push_unsubscribe', { p_endpoint: subscription.endpoint });
        await subscription.unsubscribe();
      }
    },
  };
}
