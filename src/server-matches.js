/* Beta only: head to head against a friend. Farkle and Blackjack run on the demo's boards; Liar's Dice has its own file. */
import { SUITS, pounds, STAKE } from './rules.js';
import { HOOKS } from './hooks.js';
import { $, I, esc } from './helpers.js';
import { toast } from './dialogs.js';
import { gamesChanged, renderAll, renderBalances, renderOverlays } from './pages.js';
import { BlackjackGame, FarkleGame, GAMES, GAME_VIEWS, GI, H2H, cap, dieSVG } from './games.js';
import { Challenge } from './challenges.js';
import { Social } from './server-social.js';
import { whoLink } from './who.js';

export function useServerMatches(rpc, refresh) {
  const { open } = Challenge;
  /* ---- Head to head ---- */
  let dealt = null; // which match and step the board shows
  H2H.matches = [];
  H2H.friends = () => Social.box.friends;
  H2H.pick = function (game) {
    if (!Social.box.friends.length) {
      toast('Add a friend first.');
      return HOOKS.goPage(3);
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
    el.style.cssText = Social.fill(+el.value, +el.min, +el.max);
    if (el.dataset.pick === 'stake') {
      p.stake = +el.value;
      $('[data-out="stake"]').textContent = Social.pot(p.stake);
    } else {
      p.target = Social.TARGETS[p.game][+el.value];
      $('[data-out="target"]').textContent = Social.lengthName(p.game, p.target);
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
      toast(`${GAMES[game].title} challenge sent to ${Social.friend(id).name}`);
      await Social.update();
      await Social.loadThread();
    } catch (e) {
      Social.say(e);
    }
  };
  H2H.play = function (id) {
    this.openId = +id;
    dealt = null;
    deal(Social.match(+id));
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
    Social.box.matches = H2H.matches = Social.box.matches.map(m => (m.id === v.id ? v : m));
    Social.painted = '';
    renderOverlays();
    HOOKS.renderFriends();
    HOOKS.renderBar();
    if (v.status !== 'active')
      refresh()
        .then(renderBalances)
        .catch(() => {});
  };
  async function move(id, action, keep, step) {
    const v = await rpc('match_play', { p_id: id, p_action: action, p_keep: keep, p_step: step });
    Social.box.matches = H2H.matches = Social.box.matches.map(m => (m.id === id ? v : m));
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
              stake: STAKE,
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
      : `<div class="mb10 dice" role="img" aria-label="The throw that farkled: ${m.last.dice.join(', ')}. Nothing scored.">${m.last.dice
          .map(n => `<span class="die dimmed">${dieSVG(n)}</span>`)
          .join('')}</div>`;
  HOOKS.matchHTML = function () {
    const m = H2H.open;
    if (!m) return '';
    const over = !open(m);
    const side = (name, score, av, lit) =>
      `<div class="side ${lit ? 'lit' : ''}">${av}<small>${esc(name.toUpperCase())}</small><b>${score}</b></div>`;
    const long = m.target > 0 && m.game !== 'liars',
      waiting = long && m.status === 'active' && !m.my_turn;
    const mine = m.game === 'liars' ? `${m.total} dice` : long ? Social.count(m.total) : H2H.scoreText(m, m.score);
    const theirs =
      m.game === 'liars'
        ? `${m.their_total} dice`
        : long
          ? Social.count(m.their_total)
          : over
            ? m.their_score == null
              ? '—'
              : H2H.scoreText(m, m.their_score)
            : m.their_done
              ? 'Played'
              : '—';
    const actions =
      m.status === 'invited' && !m.challenger
        ? Social.small('yes', m.id, `Accept · ${pounds(m.stake)}`) + Social.small('no', m.id, 'Decline')
        : m.status === 'invited'
          ? Social.small('cancel', m.id, 'Cancel challenge')
          : over && Social.friend(m.with)
            ? `<button class="gb" data-act="challenge" data-who="${m.with}" data-v="${m.game}:${m.target}:${m.stake}">Rematch</button>`
            : '';
    return `<div class="ov match-ov" data-key="match-${m.id}" role="dialog" aria-modal="true" aria-label="${Social.title(m)} against ${esc(m.with_name)}">
      <div class="mhead"><button data-act="g" data-g="h2h" data-a="close" data-v="" aria-label="Close match">${I.chevD}</button><div><b>${Social.title(m)}</b><span>${Social.length(m)} · ${pounds(m.stake)} each · pot ${pounds(m.stake * 2)}</span></div></div>
      <div class="board2">${side('You', mine, Social.face('You', 30), m.result === 'won')}<span class="v">v</span>${side(m.with_name, theirs, whoLink(m.with, Social.face(m.with_name, 30), m.with_name), m.result === 'lost')}</div>
      <div class="mverdict"><b class="${m.result === 'won' ? 'good' : m.result === 'lost' ? 'bad' : ''}">${esc(Social.state(m))}</b></div>
      ${long && m.last ? `<p class="centred t13 sec">${esc(Social.lastText(m))}</p>${blankThrow(m)}` : ''}
      ${actions ? `<div class="match-acts">${actions}</div>` : ''}<hr>
      <div class="mgame vscroll">${
        m.status === 'invited'
          ? '<p class="centred sec">Stakes are taken when the challenge is accepted. ' +
            (m.game === 'liars' ? 'Each bid then has 24 hours.' : 'Each of you then has 24 hours to play.') +
            '</p>'
          : waiting
            ? '<p class="centred sec">You get a turn once they have played. Whoever keeps the other waiting 24 hours forfeits.</p>'
            : `<div data-game="h2h-${m.game}" data-own></div>`
      }</div></div>`;
  };
  HOOKS.pickerHTML = function () {
    if (!H2H.picker) return '';
    const { game: g, only, target, stake } = H2H.picker;
    return `<div class="ov picker-ov" data-key="picker"><button class="ov-scrim" data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close"></button>
      <div class="ov-panel" role="dialog" aria-modal="true" aria-label="Play a friend">
        <div class="ov-h"><small>PLAY A FRIEND</small><button data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close">${I.x}</button></div>
        <div class="gpick">${['blackjack', 'farkle', 'liars'].map(k => `<button data-act="g" data-g="h2h" data-a="choose" data-v="${k}" aria-pressed="${g === k}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
        <label class="slide"><span data-out="target">${Social.lengthName(g, target)}</span><input type="range" data-pick="target" min="0" max="${Social.TARGETS[g].length - 1}" step="1" value="${Social.TARGETS[g].indexOf(target)}" style="${Social.fill(Social.TARGETS[g].indexOf(target), 0, Social.TARGETS[g].length - 1)}" aria-label="Game length"></label>
        <label class="slide"><span data-out="stake">${Social.pot(stake)}</span><input type="range" data-pick="stake" min="50" max="500" step="50" value="${stake}" style="${Social.fill(stake, 50, 500)}" aria-label="Stake"></label><hr>
        <div class="flist">${Social.box.friends
          .filter(f => !only || f.id === only)
          .map(
            f =>
              `<button data-act="challenge" data-who="${f.id}" data-v="${g}">${Social.face(f.name, 36)}<b>${esc(f.name)}</b><span>Challenge</span></button>`,
          )
          .join('')}</div></div></div>`;
  };

  Object.assign(Social, { deal });
}
