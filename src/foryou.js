/* The beta's For You feed: real fixtures and friends' bets on them. Ready-made long shot accumulators sit among them. A price
   button changes what the card offers; £1 bet then asks for a slide to confirm, or a place on the bet slip instead. */
import { BRAND } from './brand.js';
import { money, FLAT, STAKE } from './rules.js';
import { Saved } from './saved.js';
import { HOOKS, addActions } from './hooks.js';
import { S, accaOdds, accaStake, hasAcca, isPlaced } from './state.js';
import { $, I, KICK, MINI, esc, frac, reduceMotion, sportIcon } from './helpers.js';
import { SLIDES, fault, offSlip, slideHTML, toast } from './dialogs.js';
import { PLACEMENTS, avatar, feedPager, returnFigure } from './page-foryou.js';
import { morph } from './pager.js';
import { GAMES } from './games.js';
import { accaWords, betWords, openShare } from './share.js';
import { LIKES, accaKey, likes, loadLikes, syncLikes, toggleLike } from './likes.js';
import { inOrder, readTaste, theirSide } from './taste.js';
import { scaleNow } from './main.js';
import { whoLink, idOf } from './who.js';

export function useForYou({ rpc, events, bets, friendBets, placed }) {
  const REPOST =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M3 11V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4m14-1v1a4 4 0 0 1-4 4H3"/></svg>';
  let order = [],
    signature = '',
    pending = null,
    busy = false,
    opened = 0,
    waiting = false,
    /** @type {import('./taste.js').Taste} */
    taste = new Map(),
    fresher = null; // a newer one, used when they are next at the top of the feed
  const chosen = new Map(); // card -> the selection tapped on it

  /* ---- What is in the feed ---- */
  const open = () =>
    S.board.flatMap(g =>
      g.leagues.flatMap(l =>
        l.events.map(e => ({
          id: e.fixture.id,
          sport: g.sport,
          league: l.league,
          match: e.fixture.match,
          market: e.markets[0].name,
          picks: e.markets[0].picks.map(p => p.sel),
          starts: events()[e.fixture.id]?.starts,
        })),
      ),
    );
  const backing = f => friendBets().filter(b => b.event === f.id && f.picks.some(p => p.name === b.selection));

  /* A friend's bet is its own card. A fixture with none gets one plain card, so nothing shows twice. */
  const entries = f => {
    const by = new Map();
    for (const b of backing(f)) by.set(b.selection, (by.get(b.selection) || new Set()).add(b.name));
    return by.size
      ? [...by].map(([selection, who]) => ({ ...f, key: `${f.id}:${selection}`, selection, who: [...who] }))
      : [{ ...f, key: f.id, who: [] }];
  };

  /* ---- Ready-made long shots: outsiders and draws from the next matches, one selection a match ---- */
  const LONG_SHOTS = [
    // where each sits in the feed, how many legs it takes, and what it takes from a match
    {
      id: 'upset',
      at: 2,
      legs: 4,
      title: 'Underdog uprising',
      line: 'Four outsiders, one glorious day',
      take: 'outsider',
    },
    { id: 'draws', at: 9, legs: 4, title: 'Nobody wants it', line: 'Four draws in a row', take: 'draw' },
    {
      id: 'wild',
      at: 15,
      legs: 6,
      title: 'Tell your grandchildren',
      line: 'Six outsiders. Yes, six',
      take: 'outsider',
    },
    // built last so the others get first pick of the matches, but it leads the feed
    {
      id: 'wealth',
      at: 0,
      legs: 10,
      title: 'Generational wealth',
      line: 'Ten of the longest shots going',
      take: 'longest',
    },
  ];
  const OUTSIDER = [2.5, 9]; // decimal odds: unlikely, but not hopeless
  function longShots(all) {
    const matches = all.filter(f => f.market !== 'Winner');
    const used = new Set(); // a match goes in one accumulator only, while there are enough to go round
    const build = shot => {
      const legs = [];
      const from = [...matches.filter(f => !used.has(f.id)), ...matches.filter(f => used.has(f.id))];
      for (const f of from) {
        const pick =
          shot.take === 'draw'
            ? f.picks.find(p => p.name === 'Draw')
            : f.picks
                .filter(
                  p => shot.take === 'longest' || (p.name !== 'Draw' && p.odds >= OUTSIDER[0] && p.odds <= OUTSIDER[1]),
                )
                .sort((a, b) => b.odds - a.odds)[0];
        if (pick) legs.push({ event: f.id, match: f.match, selection: pick.name, price: pick.odds });
        if (legs.length === shot.legs) break;
      }
      if (legs.length < shot.legs) return null;
      legs.forEach(l => used.add(l.event));
      return { ...shot, legs, odds: legs.reduce((a, l) => a * l.price, 1) };
    };
    return LONG_SHOTS.map(build).filter(Boolean);
  }

  HOOKS.feedSlots = () => {
    if (S.sport === LIKES) return [];
    if (S.sport === MINI) return Object.keys(GAMES).map(game => ({ game }));
    const all = open().sort((a, b) => +new Date(a.starts) - +new Date(b.starts));
    if (fresher && !feedPager.index) [taste, fresher] = [fresher, null];
    const list = inOrder(
      (S.sport === 'For You' ? all : all.filter(f => f.sport === S.sport)).flatMap(entries),
      taste,
    ).slice(0, 30);
    // Keep the cards still while someone is part way down the feed.
    const next = `${S.sport}:${list.map(e => e.key).sort()}`;
    const keys = list.map(e => e.key);
    if (next !== signature || (!feedPager.index && String(keys) !== String(order))) {
      S.feedVersion++;
      order = keys;
      signature = next;
    }
    const byKey = new Map(list.map(e => [e.key, e]));
    /** @type {FeedCard[]} */
    const out = order.map(k => ({ fx: byKey.get(k) }));
    if (S.sport === 'For You' && out.length)
      PLACEMENTS.forEach(([game, at], dealt) => out.splice(Math.min(at + dealt, out.length), 0, { game }));
    // last, so nothing moves them: whatever someone goes for, the first and third cards are long shots
    const shots = S.sport === 'For You' ? longShots(all) : [];
    for (const acca of shots.sort((a, b) => a.at - b.at)) out.splice(Math.min(acca.at, out.length), 0, { acca });
    return out;
  };

  // only the sports that have real fixtures; set before the header is drawn
  const drawForYou = HOOKS.renderForYou;
  HOOKS.renderForYou = () => {
    S.sports = ['For You', LIKES, ...S.board.map(g => g.sport)];
    drawForYou();
    drawLikes();
  };

  /* ---- The Likes list, in place of the feed ---- */
  loadLikes();
  const freshLikes = () => {
    if (!document.hidden)
      syncLikes()
        .catch(() => {}) // the ones on this phone will do
        .then(() => readTaste(bets()))
        .then(t => (fresher = t))
        .catch(() => {}) // no connection: the order stays as it was
        .then(() => HOOKS.renderForYou());
  };
  freshLikes();
  document.addEventListener('visibilitychange', freshLikes);
  const list = document.createElement('div');
  list.className = 'likes';
  list.hidden = true;
  $('.pager').parentElement.append(list);
  /* A liked accumulator at today's prices, or null once any match in it has closed. */
  const stillOpen = (like, fixtures) => {
    const legs = like.legs.map(l => {
      const price = fixtures.find(f => f.id === l.event)?.picks.find(p => p.name === l.selection)?.odds;
      return price ? { ...l, price } : null;
    });
    return legs.every(Boolean) ? { ...like, legs, odds: legs.reduce((a, l) => a * l.price, 1) } : null;
  };
  const row = (key, title, detail, odds, bet, share) =>
    `<li data-key="${esc(key)}"><div class="t"><b>${esc(title)}</b><small>${esc(detail)}</small></div><em>${odds}</em>
      <div class="do"><button class="rl liked" data-act="foryou.unlike" data-v="${esc(key)}" aria-label="${esc(`Remove ${title} from your likes`)}">${I.heartf}<span>Liked</span></button>
      <button class="rl" ${share} aria-label="${esc(`Add ${title} to your story`)}">${I.pluscirc}<span>Add to story</span></button>
      <button class="rl" ${bet} aria-label="${esc(`Bet ${FLAT} on ${title}`)}">${I.pound}<span>${FLAT} bet</span></button></div></li>`;
  function drawLikes() {
    list.hidden = S.sport !== LIKES;
    if (list.hidden) return;
    const head = $('#fy-head');
    list.style.top = head.offsetTop + head.offsetHeight + 'px';
    $('#feed-empty').hidden = true;
    const fixtures = open();
    const rows = likes().map(like => {
      if (like.legs) {
        const a = stillOpen(like, fixtures);
        const key = `data-v="${esc(like.key)}"`;
        return (
          a &&
          row(
            like.key,
            a.title,
            a.legs.map(l => (l.selection === 'Draw' ? `Draw: ${l.match}` : l.selection)).join(', '),
            big(a.odds),
            `data-act="foryou.likedlong" ${key}`,
            `data-act="foryou.sharelong" ${key}`,
          )
        );
      }
      const f = fixtures.find(x => x.id === like.event),
        pick = f?.picks.find(x => x.name === like.selection);
      if (!pick) return null;
      const at = `data-id="${esc(f.id)}" data-v="${esc(pick.name)}"`;
      return row(
        like.key,
        pick.name === 'Draw' ? 'Draw' : `${pick.name} to win`,
        `${f.match} · ${KICK.label(f.starts)}`,
        frac(pick.odds),
        `data-act="foryou.pick" ${at}`,
        `data-act="foryou.share" ${at}`,
      );
    });
    const shown = rows.filter(Boolean);
    morph(
      list,
      shown.length
        ? `<ul>${shown.join('')}</ul>`
        : '<p>Nothing liked yet. Tap the heart on a bet and it is kept here until betting on it closes.</p>',
    );
  }

  /* ---- A card ---- */
  const names = list => (list.length < 3 ? list.join(' and ') : `${list[0]} and ${list.length - 1} others`);
  const held = (f, name) =>
    bets().some(b => b.status === 'open' && b.legs.some(l => l.selection === name && l.match === f.match));
  HOOKS.fixtureCard = f => {
    const longest = [...f.picks].sort((a, b) => b.odds - a.odds)[0];
    const named = name => f.picks.find(p => p.name === name);
    const main = named(chosen.get(f.key)) || named(f.selection) || named(theirSide(f, taste)) || longest;
    const headline =
      f.market === 'Winner'
        ? `${f.match}: ${main.name}`
        : main.name === 'Draw'
          ? 'It ends in a draw'
          : `${main.name} to win`;
    // like a repost mark: whose bet this is, small, bottom left
    const whose = f.who.length
      ? `<div class="fywho"><span class="faces">${f.who
          .slice(0, 3)
          .map(n => whoLink(idOf(n), avatar(n, 30), n))
          .join(
            '',
          )}<i aria-hidden="true">${REPOST}</i></span><b>${esc(names(f.who))} bet ${main.name === f.selection ? 'this' : `on ${esc(f.selection)}`}</b></div>`
      : '';
    const on = held(f, main.name),
      liked = S.liked.has(f.id);
    const price = p =>
      `<button class="${isPlaced(f.id, p.name) ? 'bet inslip' : 'bet'} squish" data-act="foryou.choose" data-id="${esc(f.key)}" data-v="${esc(p.name)}" aria-pressed="${p === main}" aria-label="${esc(`${p.name} at ${frac(p.odds)}`)}${isPlaced(f.id, p.name) ? ', on your bet slip' : ''}"><span class="n">${esc(p.name)}</span><span class="o">${frac(p.odds)}</span></button>`;
    let others = f.picks.length > 4 ? [...f.picks].sort((a, b) => a.odds - b.odds).slice(0, 4) : f.picks;
    if (!others.includes(main)) others = [...others.slice(0, 3), main]; // the headline's price is always on the card
    const figure = returnFigure(main.odds * STAKE);
    return `<article class="card">
      <div class="meta"><span class="badge">${sportIcon(f.sport) || '<i></i>'}${esc(f.sport)}</span><span class="mk">${esc(f.league)}</span></div>
      <div class="pmh"><h3>${esc(f.match)}</h3><p>${esc(KICK.label(f.starts))}</p></div>
      <div class="grow"></div>
      <h2 class="headline">${esc(headline)}</h2>
      <div class="hero" role="img" aria-label="${FLAT} bet on ${esc(main.name)} returns ${money(main.odds * STAKE)}"><div><span>${FLAT} returns</span></div><b style="font-size:${Math.min(80, Math.floor(380 / figure.length))}px">${figure}</b></div>
      <div class="bets">${others.map(price).join('')}</div>
      <div class="grow"></div>
      ${whose}
      <div class="foot"><div class="rail"><button class="rl" data-act="foryou.social" data-id="${esc(f.id)}" data-v="${esc(main.name)}">${I.share}<span>Share</span></button>
          <button class="rl" data-act="foryou.share" data-id="${esc(f.id)}" data-v="${esc(main.name)}">${I.pluscirc}<span>Add to story</span></button>
          <button class="rl ${liked ? 'liked' : ''}" data-act="foryou.like" data-id="${esc(f.id)}" data-v="${esc(main.name)}" aria-pressed="${liked}">${liked ? I.heartf : I.heart}<span>Like</span></button>
          ${on ? `<span class="rl on">${I.chkfill}<span>Placed</span></span>` : `<button class="rl squish" data-act="foryou.pick" data-id="${esc(f.id)}" data-v="${esc(main.name)}" aria-label="${esc(`Bet ${FLAT} on ${main.name} at ${frac(main.odds)}`)}">${I.pound}<span>${FLAT} bet</span></button>`}</div></div>
    </article>`;
  };

  /* ---- A long shot ---- */
  const sameLegs = (bet, legs) =>
    bet.legs.length === legs.length &&
    legs.every(l => bet.legs.some(b => b.selection === l.selection && b.match === l.match));
  const big = n => (n < 100 ? money(n) : `£${Math.round(n).toLocaleString('en-GB')}`);
  HOOKS.accaCard = a => {
    const on = bets().some(b => b.status === 'open' && sameLegs(b, a.legs)),
      figure = big(a.odds * STAKE),
      liked = S.liked.has(accaKey(a.legs)),
      many = a.legs.length > 6; // no room for the match under each
    return `<article class="card longshot">
      <div class="meta"><span class="badge">${I.pound}Long shot</span><span class="mk">${a.legs.length}-fold</span></div>
      <div class="grow"></div>
      <h2 class="headline">${esc(a.title)}</h2>
      <p class="accaline">${esc(a.line)}</p>
      <ul class="legs${many ? ' many' : ''}">${a.legs.map(l => `<li><span><b>${esc(many && l.selection === 'Draw' ? `Draw: ${l.match}` : l.selection)}</b><small>${esc(l.match)}</small></span><em>${frac(l.price)}</em></li>`).join('')}</ul>
      <div class="grow"></div>
      <div class="hero" role="img" aria-label="${FLAT} returns ${figure} if all ${a.legs.length} come in"><div><span>${FLAT} returns</span></div><b style="font-size:${Math.min(72, Math.floor(380 / figure.length))}px">${figure}</b></div>
      <div class="grow"></div>
      <div class="foot"><div class="rail"><button class="rl" data-act="foryou.sociallong" data-id="${a.id}">${I.share}<span>Share</span></button>
          <button class="rl" data-act="foryou.sharelong" data-id="${a.id}">${I.pluscirc}<span>Add to story</span></button>
          <button class="rl ${liked ? 'liked' : ''}" data-act="foryou.likelong" data-id="${a.id}" aria-pressed="${liked}">${liked ? I.heartf : I.heart}<span>Like</span></button>
          ${on ? `<span class="rl on">${I.chkfill}<span>Placed</span></span>` : `<button class="rl squish" data-act="foryou.long" data-id="${a.id}" aria-label="Bet ${FLAT} on ${esc(a.title)}, returns ${figure}">${I.pound}<span>${FLAT} bet</span></button>`}</div></div>
    </article>`;
  };

  /* ---- Slide to confirm ---- */
  const layer = document.createElement('div');
  layer.className = 'qb';
  layer.hidden = true;
  $('.device').appendChild(layer);

  function close() {
    pending = null;
    layer.hidden = true;
    layer.textContent = '';
  }
  /* Swiping the card down puts it away, the same as Cancel. */
  let grab = null;
  layer.addEventListener('pointerdown', e => {
    const card = e.target.closest('.qbcard');
    if (!card || busy || e.target.closest('button,.confirm-slide')) return;
    grab = { card, y: e.clientY, d: 0, t: performance.now() };
    card.setPointerCapture(e.pointerId);
    card.classList.add('held');
  });
  layer.addEventListener('pointermove', e => {
    if (grab) {
      grab.d = Math.max(0, (e.clientY - grab.y) / scaleNow);
      grab.card.style.transform = `translateY(${grab.d}px)`;
    }
  });
  const letGo = go => () => {
    if (!grab) return;
    const { card, d, t } = grab;
    grab = null;
    card.classList.remove('held');
    if (!go || (d < 80 && !(d > 16 && d / (performance.now() - t) > 0.5))) return (card.style.transform = '');
    card.style.transform = 'translateY(100%)';
    pending = null;
    setTimeout(
      () => {
        if (!pending) close();
      },
      reduceMotion ? 0 : 220,
    );
  };
  layer.addEventListener('pointerup', letGo(true));
  layer.addEventListener('pointercancel', letGo(false));
  /* The prices on screen may be the last ones saved: get today's first. False if that did not work out. */
  async function current() {
    if (!Saved.live) {
      if (waiting) return;
      waiting = true;
      toast('Getting the latest odds…');
      try {
        await Saved.ready();
      } catch {
        fault('No connection. Try again.');
        return false;
      } finally {
        waiting = false;
      }
      if (S.page || S.sheet || S.thread) return;
    }
    return true;
  }

  function sheet(label, title, detail, slip) {
    layer.innerHTML = `<button class="qbscrim" data-act="foryou.cancel" aria-label="Cancel"></button>
      <div class="qbcard" role="dialog" aria-modal="true" aria-label="Confirm your bet">
        <small>${esc(label)}</small><h3>${esc(title)}</h3><p>${esc(detail)}</p>
        <div class="qbalt"><button class="gb" data-act="foryou.acca">${slip}</button><button class="gb" data-act="foryou.cancel">Cancel</button></div>
        ${slideHTML('quick', 'Slide to place bet')}</div>`;
    opened = performance.now();
    layer.hidden = false;
    $('.knob', layer).focus({ preventScroll: true });
  }

  const onCard = id =>
    longShots(open().sort((x, y) => +new Date(x.starts) - +new Date(y.starts))).find(x => x.id === id);
  const fromList = key => {
    const like = likes().find(l => l.key === key);
    return like && stillOpen(like, open());
  };
  async function offerLong(find) {
    if (!(await current())) return;
    const a = find();
    if (!a) return toast('Betting on that has closed');
    pending = { legs: a.legs, key: crypto.randomUUID() };
    sheet(a.title, `${FLAT} on all ${a.legs.length}`, `Returns ${big(a.odds * STAKE)}`, 'Add to bet slip instead');
  }

  async function offer(id, name) {
    if (!(await current())) return;
    const f = open().find(x => x.id === id),
      p = f?.picks.find(x => x.name === name);
    if (!p) return toast('Betting on that has closed');
    const inSlip = isPlaced(id, name);
    pending = { event: id, selection: name, price: p.odds, key: crypto.randomUUID() };
    sheet(
      f.match,
      `${FLAT} on ${name}`,
      `${frac(p.odds)} · returns ${money(p.odds * STAKE)}`,
      inSlip ? 'Remove from bet slip' : 'Add to bet slip instead',
    );
  }

  /* The slip on the Bet slip page is the accumulator: one selection a match, two or more to count. */
  function toSlip() {
    if (pending.legs) {
      const { legs } = pending;
      close();
      for (const l of legs)
        if (!isPlaced(l.event, l.selection)) HOOKS.placeBet(l.event, { name: l.selection, odds: l.price });
      if (legs.every(l => isPlaced(l.event, l.selection)))
        toast(`Added. Your ${S.bets.length}-fold is on the bet slip`);
      return;
    }
    const { event, selection, price } = pending,
      had = isPlaced(event, selection);
    const swapped = !had && S.bets.some(b => b.matchId === event);
    close();
    if (had)
      return offSlip('Removed from your bet slip', () => HOOKS.placeBet(event, { name: selection, odds: price }));
    HOOKS.placeBet(event, { name: selection, odds: price });
    if (!isPlaced(event, selection)) return; // refused, and said so
    toast(
      hasAcca()
        ? `${swapped ? 'Changed' : 'Added'}. Your ${S.bets.length}-fold returns ${money(accaOdds() * (accaStake() || STAKE))}`
        : 'Added to your bet slip',
    );
  }

  SLIDES.quick = () => place();
  async function place() {
    const b = pending;
    if (!b || busy) return;
    busy = true;
    try {
      // the same key on a retry, so it cannot be charged twice
      await rpc('place_slip', {
        // a long shot's legs carry no stake of their own: the stake is on them all coming in
        p_singles: b.legs
          ? b.legs.map(({ event, selection, price }) => ({ event, selection, price, stake: 0 }))
          : [{ event: b.event, selection: b.selection, price: b.price, stake: BRAND.stake }],
        p_acca: b.legs ? BRAND.stake : null,
        p_key: b.key,
      });
      close();
      toast('Bet placed');
      await placed(false);
    } catch (e) {
      close();
      fault(e.message.charAt(0).toUpperCase() + e.message.slice(1));
      if (/price|closed|offered/.test(e.message)) await placed(true).catch(() => {});
    }
    busy = false;
  }

  const actions = {
    choose({ id, v }) {
      chosen.set(id, v);
      HOOKS.renderForYou();
    },
    pick: ({ id, v }) => offer(id, v),
    long: ({ id }) => offerLong(() => onCard(id)),
    likedlong: ({ v }) => offerLong(() => fromList(v)),
    sharelong({ id, v }) {
      const a = id ? onCard(id) : fromList(v);
      if (a) HOOKS.shareBet({ acca: { title: a.title, legs: a.legs } });
    },
    like({ id, v }) {
      toggleLike({ key: id, event: id, selection: v });
      HOOKS.renderForYou();
    },
    likelong({ id }) {
      const a = onCard(id);
      if (!a) return;
      toggleLike({ key: accaKey(a.legs), title: a.title, legs: a.legs });
      HOOKS.renderForYou();
    },
    unlike({ v }) {
      const like = likes().find(l => l.key === v);
      if (like) toggleLike(like);
      HOOKS.renderForYou();
    },
    cancel: () => !busy && close(),
    acca: () => pending && !busy && toSlip(),
    // "share" is your story, inside the app; "social" is other apps
    share: ({ id, v }) => HOOKS.shareBet({ matchId: id, selection: v }),
    social({ id, v }) {
      const f = open().find(x => x.id === id),
        pick = f?.picks.find(x => x.name === v);
      if (!pick) return toast('Betting on that has closed');
      openShare(betWords({ ...f, selection: v, price: pick.odds }), { legs: [{ event: id, selection: v }] });
    },
    sociallong({ id }) {
      const a = onCard(id);
      if (a) openShare(accaWords(a), { legs: a.legs });
    },
  };
  addActions('foryou', actions, (name, data, button, e) => {
    // the second half of a double tap on a price must not press whatever has just appeared under it
    if (pending && e.detail && performance.now() - opened < 500) return;
    actions[name](data);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pending && !busy) close();
  });
}
