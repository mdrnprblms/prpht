/* The beta's For You feed: real fixtures, friends' bets on them, and a £1 quick bet
   confirmed by sliding, or a place on the bet slip instead. */
function useForYou({ rpc, events, bets, friendBets, placed }) {
  const STAKE = 100; // pence
  const REPOST =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M3 11V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4m14-1v1a4 4 0 0 1-4 4H3"/></svg>';
  let order = [],
    signature = '',
    pending = null,
    busy = false,
    opened = 0,
    waiting = false;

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

  feedSlots = () => {
    if (S.sport === MINI) return Object.keys(GAMES).map(game => ({ game }));
    const all = open().sort((a, b) => new Date(a.starts) - new Date(b.starts));
    // friends' bets first, then what starts soonest
    const list = (S.sport === 'For You' ? all : all.filter(f => f.sport === S.sport))
      .flatMap(entries)
      .sort((a, b) => !!b.who.length - !!a.who.length)
      .slice(0, 30);
    // Keep the cards still while someone is part way down the feed.
    const next = `${S.sport}:${list.map(e => e.key).sort()}`;
    const keys = list.map(e => e.key);
    if (next !== signature || (!feedPager.index && String(keys) !== String(order))) {
      S.feedVersion++;
      order = keys;
      signature = next;
    }
    const byKey = new Map(list.map(e => [e.key, e]));
    const out = order.map(k => ({ fx: byKey.get(k) }));
    if (S.sport === 'For You' && out.length)
      PLACEMENTS.forEach(([game, at], dealt) => out.splice(Math.min(at + dealt, out.length), 0, { game }));
    return out;
  };

  // only the sports that have real fixtures; set before the header is drawn
  const drawForYou = renderForYou;
  renderForYou = () => {
    D.sportsList = ['For You', ...S.board.map(g => g.sport)];
    drawForYou();
  };

  /* ---- A card ---- */
  const names = list => (list.length < 3 ? list.join(' and ') : `${list[0]} and ${list.length - 1} others`);
  const held = (f, name) =>
    bets().some(b => b.status === 'open' && b.legs.some(l => l.selection === name && l.match === f.match));
  fixtureCard = f => {
    const favourite = [...f.picks].sort((a, b) => a.odds - b.odds)[0];
    const main = f.picks.find(p => p.name === f.selection) || favourite;
    const headline =
      f.market === 'Winner'
        ? f.selection
          ? `${f.match}: ${main.name}`
          : f.match
        : main.name === 'Draw'
          ? 'It ends in a draw'
          : `${main.name} to win`;
    // like a repost mark: whose bet this is, small, bottom left
    const whose = f.who.length
      ? `<div class="fywho"><span class="faces">${f.who
          .slice(0, 3)
          .map(n => avatar(n, 30))
          .join('')}<i aria-hidden="true">${REPOST}</i></span><b>${esc(names(f.who))} bet this</b></div>`
      : '';
    const on = held(f, main.name),
      liked = S.liked.has(f.id);
    const pick = (p, cls, inner, label) =>
      `<button class="${cls} squish" data-fy="pick" data-id="${esc(f.id)}" data-v="${esc(p.name)}" aria-label="${esc(label)}${isPlaced(f.id, p.name) ? ', on your bet slip' : ''}">${inner}</button>`;
    let others = f.picks.length > 4 ? [...f.picks].sort((a, b) => a.odds - b.odds).slice(0, 4) : f.picks;
    if (!others.includes(main)) others = [...others.slice(0, 3), main]; // the headline's price is always on the card
    const figure = returnFigure(main.odds);
    return `<article class="card">
      <div class="meta"><span class="badge">${sportIcon(f.sport) || '<i></i>'}${esc(f.sport)}</span><span class="mk">${esc(f.league)}</span></div>
      <div class="pmh"><h3>${esc(f.match)}</h3><p>${esc(KICK.label(f.starts))}</p></div>
      <div class="grow"></div>
      <h2 class="headline">${esc(headline)}</h2>
      <div class="grow"></div>
      <div class="hero" role="img" aria-label="£1 bet on ${esc(main.name)} returns ${money(main.odds)}"><div><span>£1 returns</span></div><b style="font-size:${Math.min(80, Math.floor(380 / figure.length))}px">${figure}</b></div>
      <div class="bets">${others.map(p => pick(p, isPlaced(f.id, p.name) ? 'bet inslip' : 'bet', `<span class="n">${esc(p.name)}</span><span class="o">${frac(p.odds)}</span>`, `Bet £1 on ${p.name} at ${frac(p.odds)}`)).join('')}</div>
      <div class="grow"></div>
      ${whose}
      <div class="foot"><div class="rail"><button class="rl" data-fy="share" data-id="${esc(f.id)}" data-v="${esc(main.name)}">${I.pluscirc}<span>Add to story</span></button>
          <button class="rl ${liked ? 'liked' : ''}" data-act="like" data-fx="${esc(f.id)}" aria-pressed="${liked}">${liked ? I.heartf : I.heart}<span>Like</span></button>
          ${on ? `<span class="rl on">${I.chkfill}<span>Placed</span></span>` : pick(main, 'rl', `${I.pound}<span>£1 bet</span>`, `Bet £1 on ${main.name} at ${frac(main.odds)}`)}</div></div>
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
  async function offer(id, name) {
    if (!Saved.live) {
      // the prices on screen are the last ones saved: get today's first
      if (waiting) return;
      waiting = true;
      toast('Getting the latest odds…');
      try {
        await Saved.ready();
      } catch {
        return fault('No connection. Try again.');
      } finally {
        waiting = false;
      }
      if (S.page || S.sheet || S.thread) return;
    }
    const f = open().find(x => x.id === id),
      p = f?.picks.find(x => x.name === name);
    if (!p) return toast('Betting on that has closed');
    const inSlip = isPlaced(id, name);
    pending = { event: id, selection: name, price: p.odds, key: crypto.randomUUID() };
    layer.innerHTML = `<button class="qbscrim" data-fy="cancel" aria-label="Cancel"></button>
      <div class="qbcard" role="dialog" aria-modal="true" aria-label="Confirm your bet">
        <small>${esc(f.match)}</small><h3>£1 on ${esc(name)}</h3><p>${frac(p.odds)} · returns ${money(p.odds)}</p>
        <div class="qbalt"><button class="gb" data-fy="acca">${inSlip ? 'Remove from bet slip' : 'Add to bet slip instead'}</button><button class="gb" data-fy="cancel">Cancel</button></div>
        ${slideHTML('quick', 'Slide to place bet')}</div>`;
    opened = performance.now();
    layer.hidden = false;
    $('.knob', layer).focus({ preventScroll: true });
  }

  /* The slip on the Bet slip page is the accumulator: one selection a match, two or more to count. */
  function toSlip() {
    const { event, selection, price } = pending,
      had = isPlaced(event, selection);
    const swapped = !had && S.bets.some(b => b.matchId === event);
    close();
    if (had) return offSlip('Removed from your bet slip', () => placeBet(event, { name: selection, odds: price }));
    placeBet(event, { name: selection, odds: price });
    if (!isPlaced(event, selection)) return; // refused, and said so
    toast(
      hasAcca()
        ? `${swapped ? 'Changed' : 'Added'}. Your ${S.bets.length}-fold returns ${money(accaOdds() * (accaStake() || 1))}`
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
        p_singles: [{ event: b.event, selection: b.selection, price: b.price, stake: STAKE }],
        p_acca: null,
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

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-fy]');
    if (!t) return;
    const { fy, id, v } = t.dataset;
    // the second half of a double tap on a price must not press whatever has just appeared under it
    if (pending && e.detail && performance.now() - opened < 500) return;
    if (fy === 'pick') offer(id, v);
    if (fy === 'cancel' && !busy) close();
    if (fy === 'acca' && pending && !busy) toSlip();
    if (fy === 'share') shareBet({ matchId: id, selection: v });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pending && !busy) close();
  });

  const style = document.createElement('style');
  style.textContent = `.fywho{display:flex;align-items:center;gap:12px;margin-bottom:10px;font-size:.7059rem;flex:none}
    .fywho .faces{position:relative;display:flex}.fywho .faces>.av{border:2px solid var(--sys-bg);box-sizing:content-box}.fywho .faces>.framed{margin:2px}
    .fywho .faces>*+:not(i){margin-left:-10px}
    .fywho .faces i{position:absolute;right:-6px;bottom:-3px;display:grid;place-items:center;width:17px;height:17px;border-radius:50%;background:#FDB927;color:#000}
    .fywho .faces i svg{width:11px;height:11px}
    .qbalt{display:flex;justify-content:center;gap:10px;margin-bottom:18px}
    #feed .bet.inslip{background:var(--accent);color:var(--on-accent)}#feed .bet.inslip *{color:inherit}
    #feed .bets{flex:none}#feed .bets .bet{flex:1}
    .qb{position:absolute;inset:0;z-index:55;display:flex;flex-direction:column;justify-content:flex-end}
    .qb[hidden]{display:none}
    .qbscrim{position:absolute;inset:0;background:rgba(0,0,0,.45)}
    .qbcard{touch-action:none;transition:transform .22s cubic-bezier(.32,.72,0,1)}.qbcard.held{transition:none}
    .qbcard{position:relative;background:var(--sys-bg);border-radius:24px 24px 0 0;padding:20px 20px calc(var(--safe-bot) + 12px);text-align:center}
    .qbcard small{font-size:.7059rem;color:var(--label2)}.qbcard h3{font-size:1.2941rem;font-weight:900;margin:6px 0 2px}.qbcard p{font-size:.8235rem;margin-bottom:16px}
`;
  document.head.appendChild(style);
}
