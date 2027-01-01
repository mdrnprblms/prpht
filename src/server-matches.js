/* Beta only: head to head against a friend. Farkle and Blackjack run on the demo's boards; Liar's Dice has its own file. */
import { SUITS, pounds, STAKE } from './rules.js';
import { HOOKS } from './hooks.js';
import { $, I, esc } from './helpers.js';
import { toast } from './dialogs.js';
import { gamesChanged, renderAll, renderBalances, renderOverlays } from './pages.js';
import { BlackjackGame, DEAL, FarkleGame, TURN, sleep, GAMES, GAME_VIEWS, GI, H2H, cap, dieSVG } from './games.js';
import { Challenge } from './challenges.js';
import { Social } from './server-social.js';
import { diceButton } from './skins.js';
import { whoLink } from './who.js';
import { finale, firstWatch, watchedBefore } from './finale.js';

export function useServerMatches(rpc, refresh) {
  const { open } = Challenge;
  /* ---- Head to head ---- */
  let dealt = null; // which match and step the board shows
  let staged = null; // the match without its result, shown until the cards have been turned over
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
    staged = null;
    this.openId = null;
    dealt = null;
    renderAll();
  };

  const card = c => ({ rank: (c % 13) + 1, suit: SUITS[Math.floor(c / 13)] });
  const stamp = m => [m.id, m.step, m.status, m.score, m.my_turn].join();
  /* Puts the server's version of the match on the board, unless it is already there. */
  function deal(m) {
    if (!m || dealt === stamp(m)) return;
    dealt = stamp(m);
    staged = null;
    if (m.game === 'farkle') H2H.farkle = farkleBoard(m);
    else if (m.game === 'blackjack') H2H.blackjack = blackjackBoard(m);
    conclude(m);
  }
  /* What has just been decided: the match, or a hand of a longer one. Null while neither has. */
  function ending(m) {
    const hand = m.game === 'blackjack' && m.target > 0 ? m.last : null;
    if (m.status !== 'settled' && !hand) return null;
    return {
      over: m.status === 'settled',
      key: m.status === 'settled' ? `${m.id}` : `${m.id}:${JSON.stringify(hand)}`,
      result: m.status === 'settled' ? m.result : hand.result,
      mine: hand ? hand.mine?.cards : m.cards,
      theirs: hand ? hand.theirs?.cards : m.their_cards,
    };
  }
  H2H.listed = matches =>
    watchedBefore(
      'match',
      matches
        .map(ending)
        .filter(Boolean)
        .map(e => e.key),
    );
  /* Plays an ending the first time it is seen: their cards one at a time, then who won. */
  async function conclude(m, laid = false) {
    const end = ending(m),
      board = H2H.blackjack,
      here = () => H2H.openId === m.id && dealt === stamp(m);
    if (!end || !here() || !firstWatch('match', end.key)) return;
    if (m.game === 'blackjack' && end.mine && end.theirs) {
      const won = end.result === 'won' ? 1 : 0,
        lost = end.result === 'lost' ? 1 : 0;
      staged = {
        ...m,
        turning: true,
        status: 'active',
        result: null,
        their_score: null,
        their_done: true,
        total: m.total - (m.target ? won : 0),
        their_total: m.their_total - (m.target ? lost : 0),
      };
      await board.reveal(end.mine, end.theirs, laid);
      if (!here()) return;
      if (!end.over) {
        finale({ result: end.result, word: { won: 'Your hand', lost: 'Their hand' }[end.result] });
        await sleep(1500);
        if (!here()) return;
      }
      staged = null;
      board.show(m);
      renderOverlays();
    } else await sleep(600);
    if (end.over && here())
      finale({ result: end.result, stake: m.stake / 100, returns: end.result === 'won' ? (m.stake * 2) / 100 : 0 });
  }
  H2H.put = v => {
    // a game in its own file hands back the new state
    Social.box.matches = H2H.matches = Social.box.matches.map(m => (m.id === v.id ? v : m));
    Social.painted = '';
    renderOverlays();
    HOOKS.renderFriends();
    HOOKS.renderBar();
    dealt = stamp(v);
    conclude(v);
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
    const b = Object.assign(new BlackjackGame(m.with_name, () => {}), { show: null, reveal: null });
    const show = v => {
      b.shown = Infinity;
      b.flair = v.status === 'settled' && v.result !== 'tie' ? v.result : '';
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
    b.show = next => {
      v = next;
      show(v);
    };
    /* One card at a time from the deck, after those already there. */
    async function lay(cards, had) {
      b.phase = 'dealing';
      const [box] = b.hands.length ? b.hands : (b.hands = [b.box()]);
      for (let n = had; n < cards.length; n++) {
        box.cards = cards.slice(0, n + 1).map(card);
        gamesChanged();
        await sleep(n + 1 < cards.length ? DEAL : TURN);
      }
    }
    /* Theirs arrive face down, then are turned over in order. */
    b.reveal = async (mine, theirs, laid) => {
      if (!laid) {
        b.hands = [];
        b.dealer = [];
        await lay(mine, 0);
      }
      b.phase = 'dealerTurn';
      b.shown = 0;
      b.dealer = theirs.map(card);
      renderOverlays();
      await sleep(TURN);
      for (b.shown = 1; b.shown <= theirs.length; b.shown++) {
        gamesChanged();
        await sleep(TURN);
      }
    };
    const act = async action => {
      if (b.busy) return;
      b.phase = 'dealing';
      b.note = null;
      gamesChanged();
      const was = v,
        had = b.hands[0]?.cards.length ?? 0;
      staged = was;
      try {
        v = await move(v.id, action, null, v.step);
      } catch (e) {
        staged = null;
        b.note = cap(e.message);
        show(v);
        return renderOverlays();
      }
      if (H2H.blackjack !== b || H2H.openId !== v.id) return;
      dealt = stamp(v);
      // a hand that ends one of several has already made way for the next, so its cards are in `last`
      const cards = v.cards || (JSON.stringify(v.last) === JSON.stringify(was.last) ? null : v.last?.mine?.cards);
      if (cards) await lay(cards, had);
      if (H2H.blackjack !== b || dealt !== stamp(v)) return;
      staged = null;
      conclude(v, true);
      if (staged) return; // it is playing the ending, and shows the result itself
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
      dealt = stamp(v);
      // in a longer match a farkle passes the dice at once, so the throw comes back with the last turn
      const lost = !v.dice && v.last?.mine && !v.last.points ? v.last.dice : null;
      if (lost) {
        f.blank = true; // keeps the table up while you look at it
        f.setAside = action === 'start' ? 0 : f.total;
        f.stream = lost;
        f.drawn = 0;
        f.phase = 'choosing';
        await f.throwDice(lost.length);
      } else if (action !== 'bank' && v.dice) {
        // tumble the new throw into place
        f.setAside = v.set_aside;
        f.stream = v.dice;
        f.drawn = 0;
        f.phase = 'choosing';
        await f.throwDice(v.dice.length);
      }
      if (v.score != null) show();
      renderOverlays();
      conclude(v);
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

  // how the last turn went, and if it ended with nothing the throw that did it, so the player can see why
  const lastTurn = m =>
    !m.last.dice
      ? `<p class="centred t13 sec">${esc(Social.lastText(m))}</p>`
      : `<p class="farkle-call">${esc(m.last.mine ? 'You' : m.with_name)} farkled!</p>
         <div class="mb10 dice" role="img" aria-label="The throw that farkled: ${m.last.dice.join(', ')}. Nothing scored.">${m.last.dice
           .map(n => `<span class="die">${dieSVG(n)}</span>`)
           .join('')}</div>`;
  HOOKS.matchHTML = function () {
    const m = staged?.id === H2H.openId ? staged : H2H.open;
    if (!m) return '';
    const over = !open(m);
    const side = (name, score, av, lit) =>
      `<div class="side ${lit ? 'lit' : ''}">${av}<small>${esc(name.toUpperCase())}</small><b>${score}</b></div>`;
    const long = m.target > 0 && m.game !== 'liars',
      shown = m.game === 'farkle' && H2H.farkle?.blank, // your farkle is still on the table
      waiting = long && m.status === 'active' && !m.my_turn && !m.turning && !shown;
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
      <div class="mhead"><button data-act="g" data-g="h2h" data-a="close" data-v="" aria-label="Close match">${I.chevD}</button><div><b>${Social.title(m)}</b><span>${Social.length(m)} · ${pounds(m.stake)} each · pot ${pounds(m.stake * 2)}</span></div>${m.status === 'active' ? diceButton(m.game) : ''}</div>
      <div class="board2">${side('You', mine, Social.face('You', 30), m.result === 'won')}<span class="v">v</span>${side(m.with_name, theirs, whoLink(m.with, Social.face(m.with_name, 30), m.with_name), m.result === 'lost')}</div>
      <div class="mverdict"><b class="${m.result === 'won' ? 'good' : m.result === 'lost' ? 'bad' : ''}">${m.turning ? 'Both hands are in' : esc(Social.state(m))}</b></div>
      ${long && m.last && !m.turning && !shown ? lastTurn(m) : ''}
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
        <div class="ov-h"><small>PLAY A FRIEND</small><span class="grow"></span>${HOOKS.boardButton(g)}<button data-act="g" data-g="h2h" data-a="cancel" data-v="" aria-label="Close">${I.x}</button></div>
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
