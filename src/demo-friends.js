/* Demo only: friends who are not there: messages, sharing and head to head. */
import { BRAND } from './brand.js';
import { RGS, farkleTurn, handScore, money, pence, randomHex, STAKE, FLAT } from './rules.js';
import { HOOKS } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, I, esc, frac } from './helpers.js';
import { toast } from './dialogs.js';
import { Pager, morph } from './pager.js';
import { avatar } from './page-foryou.js';
import { renderAll, renderOverlays } from './pages.js';
import { closeSheet, openSheet } from './sheets.js';
import { Bank, BlackjackGame, FarkleGame, GAMES, GI, H2H, sleep } from './games.js';
import { FRIEND_BETS } from './demo-groups.js';

export const nowLabel = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};

export const convo = id => S.convos.find(c => c.id === id);

export const sys = text => ({ system: true, text, t: 'now' });

function lastLine(c) {
  const m = c.msgs[c.msgs.length - 1];
  return !m ? '' : m.kindBet ? I.target + esc(m.line) : esc(m.text);
}

const stack = (names, size) => `<span class="stackav">${names.map(n => avatar(n, size)).join('')}</span>`;

const convoAvatar = (c, size = 44) => {
  if (!c.group) return avatar(c.who, size); // their picture or their initial, framed if they have the frame
  const faces = (c.members || []).filter(m => m !== 'You').slice(0, 2);
  return faces.length ? stack(faces, Math.round(size * 0.77)) : disc(c.who[0], c.color, size);
};

export const disc = (letter, color, size) =>
  `<span class="av" style="width:${size}px;height:${size}px;background:${color};font-size:${size * 0.42}px" aria-hidden="true">${esc(letter)}</span>`;

function friendCard(b, i) {
  const on = isPlaced(b.matchId, b.selection);
  return `<article class="fcard"><div class="who">${avatar(b.who, 36)}<div><b>${esc(b.who)}</b><span>${esc(b.ago)}</span></div></div><div class="grow"></div>
    <h3>${esc(b.line)}</h3><q>“${esc(b.note)}”</q><div class="grow"></div>
    <div class="foot"><div class="acts"><button class="copy squish" data-act="copy" data-i="${i}">${on ? I.check : I.copy}${on ? 'Placed' : `Copy ${FLAT}`}</button>
    <button class="rnd" data-act="sharef" data-i="${i}" aria-label="Share this bet">${I.share}</button></div>
    <div class="r"><b>${frac(b.odds)}</b><span>${esc(b.match)}</span></div></div></article>`;
}

/* The feed of friends' bets, a card a swipe. */
export let friendPager;
export function useFriendPager() {
  friendPager = new Pager($('#fr-feed'));
}
HOOKS.renderFriends = function () {
  friendPager.set('friends', FRIEND_BETS.map(friendCard));
  morph(
    $('#fr-msgs'),
    `<div class="msg-h"><small>MESSAGES</small><span><button class="gb" data-act="friendgame" data-v="">+ Game</button><button class="gb" data-act="newbet">+ Group bet</button></span></div>
    <div class="fill vscroll"><div class="above-bar">${S.convos
      .map(c => {
        const last = c.msgs[c.msgs.length - 1];
        return `<button class="convo" data-key="${esc(c.id)}" data-act="thread" data-id="${esc(c.id)}">${convoAvatar(c)}<div class="m"><b>${esc(c.who)}${c.group ? `<em> · ${(c.members || []).length}</em>` : ''}</b><span>${lastLine(c)}</span></div>
        <small class="ter">${esc(last ? last.t : '')}</small>${I.chevR}</button>`;
      })
      .join('')}</div></div>`,
  );
};

HOOKS.renderThread = function () {
  const host = $('#thread-host'),
    c = S.thread && convo(S.thread);
  if (!c) {
    host.textContent = '';
    return;
  }
  const msgs = c.msgs
    .map(m => {
      if (m.system) return `<div class="sysmsg"><span>${esc(m.text)}</span></div>`;
      const me = m.fromMe;
      if (m.kindBet)
        return `<div class="bub ${me ? 'me' : ''}"><div class="bb"><div class="h">${I.trophy}${esc(m.match)}</div><p>${esc(m.line)}</p><div class="f">
        <button class="pill squish" data-act="bet" data-fx="${m.matchId}" data-sn="${esc(m.selection)}" data-o="${m.odds}">${isPlaced(m.matchId, m.selection) ? 'On slip ✓' : `${FLAT} bet ` + esc(m.selection)}</button><b>${frac(m.odds)}</b></div></div></div>`;
      const sender = !me && c.group && m.who ? `<small class="who">${esc(m.who)}</small>` : '';
      return `<div class="bub ${me ? 'me' : ''}"><div class="tcol">${sender}<div class="tb" style="${me ? `background:${c.color}d9` : ''}">${esc(m.text)}</div><small class="ts">${esc(m.t || '')}</small></div></div>`;
    })
    .join('');
  const games = c.group
    ? ''
    : `<div class="tgames" data-key="games"><div class="chips-row"><small>PLAY</small>${['blackjack', 'farkle'].map(k => `<button class="friend" data-act="challenge" data-who="${esc(c.who)}" data-v="${k}" aria-label="Challenge ${esc(c.who)} to ${GAMES[k].title}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
    ${H2H.openWith(c.who)
      .map(
        m =>
          `<button class="openm" data-act="playmatch" data-id="${m.id}"><i>${GI[m.game]}</i><span><b>${GAMES[m.game].title} · waiting on you</b><small>${money(m.stake)} each · pot ${money(m.stake * 2)}</small></span><em>Play</em></button>`,
      )
      .join('')}</div>`;
  const fresh = !$('.thread-v', host),
    count = c.msgs.length,
    body0 = $('[data-th]', host);
  const grew = body0 && +body0.dataset.n !== count;
  morph(
    host,
    `<div class="push thread-v"><div class="nav"><button class="nb l" data-act="back" aria-label="Back">${I.chevL}</button><h2>${convoAvatar(c, 28)}${esc(c.who)}</h2><span></span></div>
    ${games}<div class="fill p0 sheet-body" data-key="msgs" data-th data-n="${count}"><div class="thread">${msgs}</div></div>
    <form class="composer" id="composer" data-key="composer"><input id="msg-in" type="text" placeholder="Message" autocomplete="off" aria-label="Message"><button type="submit" class="send" aria-label="Send">${I.up}</button></form></div>`,
  );
  const body = $('[data-th]', host);
  if (fresh || grew) body.scrollTop = body.scrollHeight;
};

HOOKS.sendMessage = function () {
  const i = $('#msg-in'),
    text = i?.value.trim(),
    c = convo(S.thread);
  if (!text || !c) return;
  c.msgs.push({ fromMe: true, text, t: nowLabel() });
  i.value = '';
  renderAll();
  i.focus();
};

HOOKS.openThread = function (id) {
  if (S.sheet) closeSheet();
  S.thread = id;
  HOOKS.renderThread();
};

HOOKS.shareBet = function (data) {
  S.share = data;
  openSheet('share');
};

export function sheetShare() {
  return `<div class="shline"><small>Sharing</small><b>${esc(S.share.line)}</b></div>
    <div class="shgrid">${S.convos.map(c => `<button data-act="shareto" data-id="${esc(c.id)}">${convoAvatar(c)}<span>${esc(c.who.length > 14 ? c.who.slice(0, 13) + '…' : c.who)}</span></button>`).join('')}</div>`;
}

HOOKS.pickerHTML = function () {
  if (!H2H.picker) return '';
  const g = H2H.picker.game;
  return `<div class="ov picker-ov" data-key="picker"><button class="ov-scrim" data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close"></button>
    <div class="ov-panel" role="dialog" aria-modal="true" aria-label="Play a friend">
      <div class="ov-h"><small>PLAY A FRIEND</small><button data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close">${I.x}</button></div>
      <div class="gpick">${['blackjack', 'farkle'].map(k => `<button data-act="g" data-g="h2h" data-a="choose" data-v="${k}" aria-pressed="${g === k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
      <p>${money(STAKE)} each · winner takes ${money(STAKE * 2)}</p><hr>
      <div class="flist">${H2H.friends()
        .map(
          f =>
            `<button data-act="challenge" data-who="${f}" data-v="${g}">${avatar(f, 36)}<b>${f}</b><span>Challenge</span></button>`,
        )
        .join('')}</div></div></div>`;
};

HOOKS.matchHTML = function () {
  const m = H2H.open;
  if (!m) return '';
  const res = H2H.result(m);
  const side = (name, score, av, lit) =>
    `<div class="side ${lit ? 'lit' : ''}">${av}<small>${esc(name.toUpperCase())}</small><b>${H2H.scoreText(m, score)}</b></div>`;
  const verdict = H2H.theirTurn
    ? `<span class="sec">${esc(m.opponent)} is playing…</span>`
    : res
      ? `<b class="${res === 'won' ? 'good' : res === 'lost' ? 'bad' : ''}">${res === 'won' ? `You win ${money(m.payout)}` : res === 'lost' ? `${esc(m.opponent)} takes it` : 'Tie — stake back'}</b>`
      : '';
  return `<div class="ov match-ov" data-key="match-${m.id}" role="dialog" aria-modal="true" aria-label="${GAMES[m.game].title} against ${esc(m.opponent)}">
    <div class="mhead"><button data-act="g" data-g="h2h" data-a="close" data-v="" aria-label="Close match">${I.chevD}</button><div><b>${GAMES[m.game].title}</b><span>${money(m.stake)} each · pot ${money(m.stake * 2)}</span></div></div>
    <div class="board2">${side('You', m.mine, '<span class="av me-av">Y</span>', res === 'won')}<span class="v">v</span>${side(m.opponent, m.theirs, avatar(m.opponent, 30), res === 'lost')}</div>
    <div class="mverdict">${verdict}</div><hr>
    <div class="mgame vscroll"><div data-game="h2h-${m.game}" data-own></div></div></div>`;
};

/* A match against a friend, who plays at once. */
Object.assign(
  H2H,
  /** @type {ThisType<any>} */ ({
    theirTurn: false,
    friends: () => [...new Set(FRIEND_BETS.map(b => b.who))].sort(),
    pick(game) {
      this.picker = { game: game || 'farkle' };
      renderOverlays();
    },
    choose(game) {
      this.picker.game = game;
      renderOverlays();
    },
    post(text, friend) {
      const msg = { fromMe: true, text, t: 'now' };
      let c = S.convos.find(c => c.who === friend);
      if (c) S.convos.splice(S.convos.indexOf(c), 1);
      else c = { id: 'h2h-' + friend.toLowerCase(), who: friend, color: BRAND.accent, msgs: [] };
      c.msgs.push(msg);
      S.convos.unshift(c);
    },
    challenge(friend, game) {
      if (!Bank.debit()) {
        toast(`Not enough balance for a ${money(STAKE)} stake`);
        return;
      }
      const match = { id: randomHex(8), game, opponent: friend, stake: STAKE, mine: null, theirs: null, payout: null };
      this.matches.unshift(match);
      this.post(
        `Challenged you to ${GAMES[game].title} · ${money(STAKE)} each, winner takes ${money(STAKE * 2)}`,
        friend,
      );
      toast(`${GAMES[game].title} challenge sent to ${friend}`);
      this.picker = null;
      this.play(match.id);
    },
    play(id) {
      this.openId = id;
      this.theirTurn = false;
      const match = this.open;
      if (match.game === 'farkle') {
        this.farkle = new FarkleGame(points => this.finishFarkle(match, points));
        renderAll();
        this.farkle.start();
      } else {
        this.blackjack = new BlackjackGame(match.opponent, (mine, theirs) => this.settle(match, mine, theirs));
        renderAll();
        this.blackjack.deal();
      }
    },
    async finishFarkle(match, mine) {
      this.theirTurn = true;
      renderOverlays();
      await sleep(900);
      const p = await RGS.farkle();
      this.theirTurn = false;
      this.settle(match, mine, farkleTurn(p.stream));
    },
    /* Walking out of a live turn settles it where it stands: no free retry on a stake already taken. */
    close() {
      const match = this.open,
        f = this.farkle,
        b = this.blackjack;
      this.openId = null;
      if (match && match.payout == null) {
        if (match.game === 'farkle') {
          const mine = f.phase === 'farkled' ? 0 : f.setAside;
          f.run++;
          RGS.farkle().then(p => this.settle(match, mine, farkleTurn(p.stream)));
        } else {
          b.onEnd = () => {};
          this.settle(match, 0, Math.max(1, handScore(b.dealer).total));
        }
      }
      renderAll();
    },
    result(m) {
      return m.mine == null ? null : m.mine > m.theirs ? 'won' : m.mine < m.theirs ? 'lost' : 'tied';
    },
    settle(match, mine, theirs) {
      if (match.payout != null) return;
      match.mine = mine;
      match.theirs = theirs;
      const result = this.result(match),
        mult = result === 'won' ? 2 : result === 'tied' ? 1 : 0;
      const t = s => this.scoreText(match, s);
      match.payout = pence(match.stake * mult);
      Bank.credit(match.payout);
      Bank.record(
        `${GAMES[match.game].title} · vs ${match.opponent}`,
        `${t(mine)} v ${t(theirs)}`,
        match.stake,
        match.payout,
        mult,
      );
      this.post(
        result === 'won'
          ? `${t(mine)} plays ${t(theirs)} — that's mine 🫡`
          : result === 'lost'
            ? `${t(mine)} plays ${t(theirs)} — all yours`
            : `${t(mine)} apiece. Tie, stakes back`,
        match.opponent,
      );
      renderAll();
    },
    openWith(friend) {
      return this.matches.filter(m => m.opponent === friend && m.payout == null);
    },
  }),
);
