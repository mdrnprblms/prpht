/* Beta only: real friends and chat in place of the demo's made-up ones. It reuses the demo's screens, replacing the
   functions that fed them. Head to head is in server-matches.js and notifications in server-push.js. */
import { BRAND } from './brand.js';
import { pounds } from './rules.js';
import { API } from './api.js';
import { HOOKS, addActions } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, $$, I, esc, frac, svg } from './helpers.js';
import { REPORT, ask, fault, messageMenu, toast } from './dialogs.js';
import { morph } from './pager.js';
import { acctBtn, avatar, balance } from './page-foryou.js';
import { renderAll, renderBalances, renderOverlays } from './pages.js';
import { closeSheet, dismissSheet } from './sheets.js';
import { GAMES, GI, H2H, cap } from './games.js';
import { Challenge } from './challenges.js';
import { News } from './news.js';
import { Outbox } from './outbox.js';
import { useServerMatches } from './server-matches.js';
import { useServerPush } from './server-push.js';
import { foldHead, groupCard, groupsHTML, isFolded, toggleFold } from './group-bets.js';
import { storiesHTML } from './group-actions.js';
import { Groups } from './server-groups.js';
import { whoLink } from './who.js';

/* What those files share. */
export const Social = {
  box: { friends: [], incoming: [], outgoing: [], blocked: [], matches: [] },
  painted: '',
  subscription: null,
  /* Games against friends kept in other files, which add themselves here so they show on this page too.
     `chat` is for those the server puts no message in the chat about. */
  /** @type {{ act: string, chat: boolean, list: () => any[], title: (g: any) => string, icon: (g: any) => string }[]} */
  others: [],
};
const CAMERA = svg(
  '<path d="M4 8a2 2 0 0 1 2-2h1.5L9 4h6l1.5 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>',
);
export function useServerSocial(rpc, refresh) {
  let chat = { id: null, msgs: [] },
    seen = null;
  const say = e => fault(API.why(e, 'Not enough balance for that stake'));
  let addError = '';
  const friend = id => Social.box.friends.find(f => f.id === id);
  const match = id => Social.box.matches.find(m => m.id === id);
  const title = m => GAMES[m.game].title;
  const { open, waitingOnMe: myMove, timeLeft } = Challenge;
  /* Those other games waiting on you, and the ones to show in the chat with a friend. */
  const othersWaiting = () =>
    Social.others.flatMap(kind =>
      kind
        .list()
        .filter(g => !g.solo && myMove(g))
        .map(g => ({ kind, g })),
    );
  const inChat = id =>
    Social.others.flatMap(kind =>
      kind.chat
        ? kind
            .list()
            .filter(g => !g.solo && g.with === id)
            .map(g => ({ kind, g }))
        : [],
    );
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
  const pot = stake => `${pounds(stake)} each · winner takes ${pounds(stake * 2)}`;
  const count = n => n.toLocaleString('en-GB');
  function lastText(m) {
    const l = m.last;
    if (!l) return '';
    if (m.game === 'farkle')
      return `${l.mine ? 'You' : m.with_name} ${l.points ? `banked ${count(l.points)}` : 'farkled'}`;
    const n = h => h.score || 'bust';
    return `Last hand: you ${n(l.mine)}, ${m.with_name} ${n(l.theirs)}. ${l.result === 'won' ? 'Yours' : l.result === 'lost' ? 'Theirs' : 'Tie'}`;
  }
  const face = (name, size) => avatar(name, size);
  const clock = iso =>
    new Date(iso).toLocaleString(
      'en-GB',
      new Date(iso).toDateString() === new Date().toDateString()
        ? { hour: '2-digit', minute: '2-digit' }
        : { day: 'numeric', month: 'short' },
    );
  const state = m => Challenge.status(m) + (Challenge.myTurn(m) ? ` · ${timeLeft(m)}` : '');

  $('#fr-feed').style.display = 'none';
  Object.assign($('#fr-msgs').style, { flex: '1', height: 'auto', minHeight: '0' });
  $('#p3').style.paddingTop = 'var(--safe-top)';

  /* ---- Friends page ---- */
  const small = (act, id, label, cls = '') =>
    `<button class="gb ${cls}" data-act="friends.${act}" data-id="${id}">${label}</button>`;
  const person = (p, buttons) =>
    `<div class="convo" data-key="p${p.id}">${whoLink(p.id, `${face(p.name, 36)}<div class="m"><b>${esc(p.name)}</b><span>@${esc(p.username)}</span></div>`, p.name)}${buttons}</div>`;
  const head = t => `<div class="msg-h"><small>${t}</small></div>`;
  /* A challenge from them not yet answered, unless they have written since. */
  const asked = f =>
    inChat(f.id).find(
      ({ g }) => g.status === 'invited' && !g.challenger && !(new Date(f.last_at || 0) > new Date(g.created_at)),
    );
  const lastLine_ = f =>
    asked(f)
      ? `${asked(f).kind.title(asked(f).g)} challenge`
      : f.last_at == null
        ? 'Say hello'
        : f.match_id
          ? 'Head to head challenge'
          : f.deleted
            ? 'Message deleted'
            : (f.mine ? 'You: ' : '') + f.body;
  HOOKS.renderFriends = function () {
    const waiting = [
      ...Social.box.matches
        .filter(m => open(m) && myMove(m))
        .map(m => ({ g: m, act: 'friends.match', icon: GI[m.game], name: title(m) })),
      ...othersWaiting().map(({ kind, g }) => ({
        g,
        act: `${kind.act}.view`,
        icon: kind.icon(g),
        name: kind.title(g),
      })),
    ];
    morph(
      $('#fr-msgs'),
      `<div class="fxhead" data-key="head"><div class="left"><button class="gb" data-act="friends.pick">+ Game</button><button class="gb" data-act="board.open" aria-label="Leaderboard">${I.trophy}</button></div><img class="logo" src="../logo.svg" alt="${BRAND.name}"><div class="right">${balance()}${acctBtn()}</div></div>
      ${Social.pushButton() ? `<div class="msg-h" data-key="push"><span>${Social.pushButton()}</span></div>` : ''}
      ${typeof storiesHTML === 'function' ? storiesHTML() : ''}
      <form class="composer add-friend" data-soc-form="add" data-key="add"><input name="username" placeholder="Add a friend by username" autocapitalize="none" autocomplete="off" spellcheck="false" aria-label="Friend's username"><button type="submit" class="gb">Add</button></form>${addError ? `<p class="fault" role="alert" data-key="adderr">${esc(addError)}</p>` : ''}
      <div class="fill vscroll" data-key="list"><div class="above-bar">
        ${Social.box.incoming.length ? head('REQUESTS') + Social.box.incoming.map(p => person(p, small('accept', p.id, 'Accept') + small('decline', p.id, 'Decline'))).join('') : ''}
        ${waiting.length ? head('WAITING ON YOU') + waiting.map(({ g, act, icon, name }) => `<div class="p4-14" data-key="w${g.id}"><button class="openm" data-act="${act}" data-id="${g.id}"><i>${icon}</i><span><b>${esc(name)} · ${esc(g.with_name)}</b><small>${esc(state(g))}</small></span><em>${g.status === 'invited' ? 'See' : 'Play'}</em></button></div>`).join('') : ''}
        ${Social.box.friends.length ? foldHead('messages', 'MESSAGES', Social.box.friends.reduce((t, f) => t + f.unread, 0) || '') : ''}
        ${
          Social.box.friends.length
            ? (isFolded('messages') ? [] : Social.box.friends)
                .map(
                  f => `<div class="convo" data-key="${f.id}">${whoLink(f.id, face(f.name, 44), f.name)}<button class="cv" data-act="friends.thread" data-id="${f.id}"><div class="m"><b>${esc(f.name)}</b><span>${esc(lastLine_(f))}</span></div>
          ${f.unread ? `<em class="unread">${f.unread}</em>` : `<small class="ter">${f.last_at ? clock(f.last_at) : ''}</small>`}${I.chevR}</button></div>`,
                )
                .join('')
            : `<p class="p8-14 t13 sec">No friends yet. Add someone by their username. Yours is <b>@${esc(Social.box.username || '')}</b>.</p>`
        }
        ${typeof groupsHTML === 'function' ? groupsHTML() : ''}
        ${Social.box.outgoing.length ? head('SENT') + Social.box.outgoing.map(p => person(p, '<small class="ter">Waiting</small>')).join('') : ''}
        ${Social.box.blocked.length ? head('BLOCKED') + Social.box.blocked.map(p => person(p, small('unblock', p.id, 'Unblock'))).join('') : ''}
      </div></div>`,
    );
  };
  const bar = HOOKS.renderBar;
  HOOKS.renderBar = function () {
    bar();
    const n =
      Social.box.incoming.length +
      Social.box.friends.reduce((t, f) => t + f.unread, 0) +
      Social.box.matches.filter(m => open(m) && myMove(m)).length +
      othersWaiting().length;
    $('#bar [data-i="3"]')?.classList.toggle('has-news', n > 0);
  };

  /* ---- Chat ---- */
  function matchCard(msg) {
    const m = match(msg.match_id);
    if (!m) return `<div class="sysmsg"><span>An older challenge</span></div>`;
    const actions =
      m.status === 'invited' && !m.challenger
        ? small('yes', m.id, `Accept · ${pounds(m.stake)}`) + small('no', m.id, 'Decline')
        : m.status === 'invited'
          ? small('cancel', m.id, 'Cancel')
          : small('match', m.id, m.status === 'active' && m.my_turn ? 'Play' : 'View');
    return `<div class="bub ${msg.mine ? 'me' : ''}" data-key="m${msg.id}"><div class="bb"><div class="h">${GI[m.game]}${title(m)} · ${length(m)} · ${pounds(m.stake)} each</div><p>${esc(state(m))}</p><div class="f">${actions}</div></div></div>`;
  }
  /* The same card, for a game kept in another file. */
  function otherCard({ kind, g }) {
    const button = (act, label) =>
        `<button class="gb" data-act="${kind.act}.${act}" data-id="${g.id}">${label}</button>`,
      stake = pounds(g.stake ?? BRAND.stake);
    const actions =
      g.status === 'invited'
        ? g.challenger
          ? button('cancel', 'Cancel')
          : button('yes', `Accept · ${stake}`) + button('no', 'Decline')
        : g.status === 'active' || g.status === 'settled'
          ? button('view', Challenge.myTurn(g) ? 'Play' : 'View')
          : '';
    return `<div class="bub ${g.challenger ? 'me' : ''}" data-key="g${g.id}"><div class="bb"><div class="h">${kind.icon(g)}${esc(kind.title(g))} · ${stake} each</div><p>${esc(state(g))}</p><div class="f">${actions}</div></div></div>`;
  }
  /* Where those cards go among the messages: when each was sent. One older than the messages loaded is left out, unless
     it is still being played. */
  function withGames(msgs, draw, id) {
    const games = inChat(id).filter(
      ({ g }) => open(g) || msgs.length < 100 || new Date(g.created_at) > new Date(msgs[0].created_at),
    );
    return [
      ...msgs.map(m => ({ at: +new Date(m.created_at), html: draw(m) })),
      ...games.map(x => ({ at: +new Date(x.g.created_at), html: otherCard(x) })),
    ].sort((a, b) => a.at - b.at);
  }
  /* Photos kept in the chat: their places in storage, and short-lived addresses to see them by. */
  const shots = new Map();
  async function signShots(msgs) {
    const due = msgs.filter(m => m.photo && !(Date.now() - shots.get(m.photo)?.at < 50 * 60000));
    if (!due.length) return;
    await Promise.all(
      due.map(async m => {
        const url = await API.signed(m.photo, 'message-photos').catch(() => '');
        if (url) shots.set(m.photo, { url, at: Date.now() });
      }),
    );
    HOOKS.renderThread();
  }
  /* A bet a friend sent, at today's prices, or null once any match in it has closed. */
  const openBet = m => {
    const legs = m.legs.map(l => ({ ...l, price: Groups.fixtures.find(f => f.id === l.event)?.prices[l.selection] }));
    return legs.every(l => l.price) ? legs : null;
  };
  const onSlip = legs => legs.every(l => isPlaced(l.event, l.selection));
  function betButton(m) {
    if (!m.legs || m.mine || m.deleted) return '';
    const legs = openBet(m);
    if (!legs) return '<small class="copybet ter">Betting closed</small>';
    const odds = frac(legs.reduce((all, l) => all * Number(l.price), 1));
    return `<button class="copybet" data-act="friends.copybet" data-id="${m.id}" ${onSlip(legs) ? 'disabled' : ''}>${onSlip(legs) ? 'On your slip' : `Copy at ${odds}`}</button>`;
  }
  function photoCard(m) {
    const what = m.deleted
      ? '<i class="ter">Message deleted</i>'
      : !m.once
        ? `<button class="shot" data-act="friends.view" data-id="${m.id}" aria-label="${esc(m.legs ? m.body : 'Photo')}. Tap to see it">${shots.has(m.photo) ? `<img src="${esc(shots.get(m.photo).url)}" alt="">` : '<span class="ter">Photo</span>'}</button>`
        : m.mine || m.opened
          ? `<span class="ter">View once photo · ${m.opened ? 'Opened' : 'Sent'}</span>`
          : `<button class="once" data-act="friends.view" data-id="${m.id}">View once photo<small>Tap to see it</small></button>`;
    return `<div class="bub ${m.mine ? 'me' : ''}" data-key="m${m.id}"><div class="tcol"><div class="${m.once || m.deleted ? 'tb' : 'tb pic'}">${what}${betButton(m)}</div><small class="ts">${clock(m.created_at)}${m.deleted ? '' : `<button class="dots" data-act="friends.more" data-id="${m.id}" aria-label="Message options">${I.dots}</button>`}</small></div></div>`;
  }
  /* A photo full screen. One to be viewed once is held only in this page, and dropped when closed. */
  function showPhoto(url, once) {
    const view = document.createElement('div');
    view.className = 'photoview';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-label', 'Photo');
    view.innerHTML = `<button data-act="friends.shut" aria-label="Close">${I.x}</button><img src="${esc(url)}" alt="Photo">${once ? '<p>You can only see this once</p>' : ''}`;
    $('.device').appendChild(view);
  }
  HOOKS.renderThread = function () {
    const host = $('#thread-host'),
      f = S.thread && friend(S.thread);
    if (!f) {
      host.textContent = '';
      return;
    }
    const msgs = chat.id === f.id ? chat.msgs : [],
      going = Outbox.html(f.id, msgs),
      draw = m =>
        m.match_id
          ? matchCard(m)
          : (m.sweep_id || m.party_id) && groupCard
            ? groupCard(m)
            : m.once || m.photo
              ? photoCard(m)
              : `<div class="bub ${m.mine ? 'me' : ''}" data-key="m${m.id}"><div class="tcol"><div class="tb" ${m.deleted ? '' : 'data-hold'}>${m.deleted ? '<i class="ter">Message deleted</i>' : esc(m.body)}</div><small class="ts">${clock(m.created_at)}${m.deleted ? '' : `<button class="dots" data-act="friends.more" data-id="${m.id}" aria-label="Message options">${I.dots}</button>`}</small></div></div>`;
    const rows = withGames(msgs, draw, f.id),
      list = rows.map(r => r.html).join(''),
      size = rows.length + going.split('data-key="o').length - 1;
    const fresh = !$('.thread-v', host),
      old = $('[data-th]', host),
      grew = old && +old.dataset.n !== size;
    const draft = $('#msg-in')?.value;
    morph(
      host,
      `<div class="push thread-v"><div class="nav"><button class="nb l" data-act="back" aria-label="Back">${I.chevL}</button><h2>${whoLink(f.id, `${face(f.name, 28)}${esc(f.name)}`, f.name)}</h2><span></span></div>
      <div class="tgames" data-key="games"><div class="chips-row"><small>PLAY</small>${['blackjack', 'farkle', 'liars'].map(k => `<button class="friend" data-act="g" data-g="h2h" data-a="with" data-v="${f.id}|${k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
        <div class="chips-row"><small>RECORD</small><span class="fill t12 sec">${f.won} won · ${f.lost} lost · ${f.tied} tied</span>${small('report', f.id, 'Report')}${small('block', f.id, 'Block')}</div></div>
      <div class="fill p0 sheet-body" data-key="msgs" data-th data-n="${size}"><div class="thread">${list}${going}</div></div>
      <form class="composer" id="composer" data-key="composer"><button type="button" class="cam" data-act="friends.photo" aria-label="Send a photo">${CAMERA}</button><input id="msg-in" type="text" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message"><button type="submit" class="send" aria-label="Send">${I.up}</button></form></div>`,
    );
    if (draft) $('#msg-in').value = draft;
    const body = $('[data-th]', host);
    if (fresh || grew) body.scrollTop = body.scrollHeight;
  };
  async function loadThread() {
    const id = S.thread;
    if (!id || !friend(id)) return;
    showThread(id, await rpc('thread', { p_with: id }));
  }
  function showThread(id, msgs) {
    if (S.thread !== id) return;
    chat = { id, msgs };
    HOOKS.renderThread();
    signShots(msgs);
  }
  HOOKS.reloadThread = loadThread;
  HOOKS.openThread = function (id) {
    if (!friend(id)) return;
    if (S.sheet) closeSheet();
    S.thread = id;
    chat = { id, msgs: [] };
    HOOKS.renderThread();
    loadThread().then(update).catch(say);
  };
  HOOKS.sendMessage = async function () {
    const input = $('#msg-in'),
      text = input?.value.trim(),
      to = S.thread;
    if (!text || !to) return;
    input.value = '';
    Outbox.add(to, text, chat.id === to ? chat.msgs : [], {
      send: key => rpc('send_message', { p_to: to, p_body: text, p_key: key }),
      reload: loadThread,
      draw: () => {
        if (S.thread === to) HOOKS.renderThread();
      },
      oops: say,
    });
    input.focus();
  };

  Object.assign(Social, {
    say,
    friend,
    match,
    title,
    TARGETS,
    lengthName,
    length,
    fill,
    pot,
    count,
    lastText,
    face,
    state,
    small,
    loadThread,
    update,
  });

  useServerMatches(rpc, refresh);

  /* ---- Keeping up to date ---- */
  /* From wherever you are: what covers the game is closed first. Unsaved work stays, with the game behind it. */
  function clearWay() {
    for (const act of ['group.closestory', 'profile.shut', 'profile.close'])
      $(`.device > :not([hidden]) [data-act="${act}"]`)?.click();
    for (const box of $$('.device > .ov')) $('[data-gw="back"]', box)?.click();
    if (S.sheet) dismissSheet();
  }
  function goToMatch(id) {
    if (!match(id)) return; // it has gone since
    clearWay();
    H2H.play(id);
  }
  /* Called by those other files when their games change. */
  function othersChanged() {
    HOOKS.renderFriends();
    HOOKS.renderBar();
    HOOKS.renderThread();
  }
  Object.assign(Social, { clearWay, othersChanged });
  function announce(next) {
    const unread = next.friends.reduce((t, f) => t + f.unread, 0),
      requests = next.incoming.length;
    const turns = next.matches.filter(m => open(m) && myMove(m)).map(m => m.id);
    H2H.listed(next.matches);
    if (seen) {
      const from = next.friends.find(f => f.unread && f.id !== S.thread);
      const turn = turns.find(id => !seen.turns.includes(id));
      if (turn) toast('A head-to-head is waiting for you.', 6000, null, () => goToMatch(turn));
      else if (requests > seen.requests) toast('You have a friend request.');
      else if (unread > seen.unread && from) toast(`New message from ${from.name}`);
    }
    seen = { unread, requests, turns };
  }
  async function update() {
    await take(await rpc('inbox'));
  }
  function take(next) {
    next.username = Social.box.username;
    announce(next);
    Social.box = next;
    H2H.matches = next.matches;
    draw();
  }
  function draw() {
    const now = JSON.stringify(Social.box) + Math.floor(Date.now() / 60000);
    if (now === Social.painted) return; // nothing changed, leave the screen alone
    Social.painted = now;
    if (S.thread && !friend(S.thread)) S.thread = null;
    if (H2H.open) Social.deal(H2H.open);
    HOOKS.renderFriends();
    HOOKS.renderBar();
    HOOKS.renderThread();
    if (H2H.open || H2H.picker) renderOverlays();
  }
  // left alone while you are taking your turn
  const playing = () =>
    H2H.open?.status === 'active' && H2H.open.score == null && (H2H.open.game !== 'liars' || H2H.open.my_turn);
  News.part('thread', {
    every: () => (S.thread && friend(S.thread) && !playing() ? 4000 : 0),
    id: () => S.thread,
    take: msgs => showThread(S.thread, msgs),
  });
  News.part('inbox', { every: () => (playing() ? 0 : S.thread || H2H.open ? 4000 : 8000), take, after: draw });

  useServerPush(rpc);

  /* ---- Actions ---- */
  const reason = () => ask(REPORT);
  const actions = {
    fold: key => {
      toggleFold(key);
      HOOKS.renderFriends();
    },
    thread: id => HOOKS.openThread(id),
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
    photo: () => HOOKS.photoMessage(S.thread),
    view: async id => {
      const m = chat.msgs.find(x => String(x.id) === id);
      if (!m || m.deleted || $('.photoview')) return;
      if (!m.once) {
        if (shots.has(m.photo)) showPhoto(shots.get(m.photo).url, false);
        return;
      }
      const path = await rpc('photo_open', { p_id: +id });
      // fetched whole at once: the server stops handing it out a moment later
      const picture = await (await fetch(await API.signed(path, 'message-photos'))).blob();
      showPhoto(URL.createObjectURL(picture), true);
      await loadThread();
    },
    copybet: id => {
      const m = chat.msgs.find(x => String(x.id) === id),
        legs = m?.legs && openBet(m);
      if (!legs) toast('Betting on that has closed');
      else {
        for (const l of legs)
          if (!isPlaced(l.event, l.selection)) HOOKS.placeBet(l.event, { name: l.selection, odds: l.price });
        if (onSlip(legs))
          toast(legs.length > 1 ? `All ${legs.length} added to your bet slip` : 'Added to your bet slip');
      }
      HOOKS.renderThread();
    },
    shut: () => {
      const view = $('.photoview');
      if (!view) return;
      const src = $('img', view).src;
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      view.remove();
    },
    more: async id => {
      const m = chat.msgs.find(x => String(x.id) === id);
      if (m && (await messageMenu(m.body, m.mine))) await actions[m.mine ? 'unsay' : 'reportmsg'](id);
    },
    notify: async () => {
      if ((await Notification.requestPermission()) !== 'granted')
        return fault('Notifications are blocked in this browser.');
      await Social.subscribe();
      toast('Notifications on');
    },
  };
  addActions('friends', actions, async (name, { id }) => {
    try {
      await actions[name](id);
      if (!['thread', 'match', 'pick', 'photo', 'view', 'shut', 'copybet', 'fold'].includes(name)) {
        Social.painted = '';
        await update();
        renderBalances();
      }
    } catch (err) {
      say(err);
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
      HOOKS.renderFriends();
    } catch (err) {
      addError = err instanceof TypeError ? 'No connection. Try again.' : cap(err.message);
      HOOKS.renderFriends();
    }
  });

  return {
    start: async username => {
      Social.box.username = username;
      renderAll();
      await update();
      renderAll();
    },
    catchUp: () => update(),
    async signOut() {
      if (Social.subscription) {
        await rpc('push_unsubscribe', { p_endpoint: Social.subscription.endpoint });
        await Social.subscription.unsubscribe();
      }
    },
  };
}
