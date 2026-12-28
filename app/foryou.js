/* The beta's For You feed: real fixtures, friends' bets on them, and a £1 quick bet
   confirmed by sliding. */
function useForYou({ rpc, events, bets, friendBets, placed }){
  const STAKE = 100;                                    // pence
  const REPOST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M3 11V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4m14-1v1a4 4 0 0 1-4 4H3"/></svg>';
  let order = [], signature = '', pending = null, busy = false;

  /* ---- What is in the feed ---- */
  const open = () => S.board.flatMap(g => g.leagues.flatMap(l => l.events.map(e =>
    ({ id: e.fixture.id, sport: g.sport, league: l.league, match: e.fixture.match, market: e.markets[0].name,
       picks: e.markets[0].picks.map(p => p.sel), starts: events()[e.fixture.id]?.starts }))));
  const backing = f => friendBets().filter(b => b.event === f.id && f.picks.some(p => p.name === b.selection));

  /* A friend's bet is its own card. A fixture with none gets one plain card, so nothing shows twice. */
  const entries = f => {
    const by = new Map();
    for (const b of backing(f)) by.set(b.selection, (by.get(b.selection) || new Set()).add(b.name));
    return by.size ? [...by].map(([selection, who]) => ({ ...f, key: `${f.id}:${selection}`, selection, who: [...who] }))
      : [{ ...f, key: f.id, who: [] }];
  };

  feedSlots = () => {
    if (S.sport === MINI) return Object.keys(GAMES).map(game => ({ game }));
    const all = open().sort((a, b) => new Date(a.starts) - new Date(b.starts));
    // friends' bets first, then what starts soonest
    const list = (S.sport === 'For You' ? all : all.filter(f => f.sport === S.sport)).flatMap(entries)
      .sort((a, b) => !!b.who.length - !!a.who.length).slice(0, 30);
    // Keep the cards still while someone is part way down the feed.
    const next = `${S.sport}:${list.map(e => e.key).sort()}`;
    const keys = list.map(e => e.key);
    if (next !== signature || (!feedPager.index && String(keys) !== String(order))){ S.feedVersion++; order = keys; signature = next; }
    const byKey = new Map(list.map(e => [e.key, e]));
    const out = order.map(k => ({ fx: byKey.get(k) }));
    if (S.sport === 'For You' && out.length) PLACEMENTS.forEach(([game, at], dealt) => out.splice(Math.min(at + dealt, out.length), 0, { game }));
    return out;
  };

  // only the sports that have real fixtures; set before the header is drawn
  const drawForYou = renderForYou;
  renderForYou = () => { D.sportsList = ['For You', ...S.board.map(g => g.sport)]; drawForYou(); };

  /* ---- A card ---- */
  const names = list => list.length < 3 ? list.join(' and ') : `${list[0]} and ${list.length - 1} others`;
  const held = (f, name) => bets().some(b => b.status === 'open' && b.legs.some(l => l.selection === name && l.match === f.match));
  fixtureCard = f => {
    const favourite = [...f.picks].sort((a, b) => a.odds - b.odds)[0];
    const main = f.picks.find(p => p.name === f.selection) || favourite;
    const headline = f.market === 'Winner' ? (f.selection ? `${f.match}: ${main.name}` : f.match)
      : main.name === 'Draw' ? 'It ends in a draw' : `${main.name} to win`;
    // like a repost mark: whose bet this is, small, bottom left
    const whose = f.who.length ? `<div class="fywho"><span class="faces">${f.who.slice(0, 3).map(n => avatar(n, 30)).join('')}<i aria-hidden="true">${REPOST}</i></span><b>${esc(names(f.who))} bet this</b></div>` : '';
    const on = held(f, main.name), liked = S.liked.has(f.id);
    const pick = (p, cls, inner, label) => `<button class="${cls} squish" data-fy="pick" data-id="${esc(f.id)}" data-v="${esc(p.name)}" aria-label="${esc(label)}">${inner}</button>`;
    const others = f.picks.length > 4 ? [...f.picks].sort((a, b) => a.odds - b.odds).slice(0, 4) : f.picks;
    const figure = returnFigure(main.odds);
    return `<article class="card">
      <div class="meta"><span class="badge" style="color:#A6BE47;background:#A6BE4726">${sportIcon(f.sport) || '<i></i>'}${esc(f.sport)}</span><span class="mk">${esc(f.league)}</span></div>
      <div class="pmh"><h3>${esc(f.match)}</h3><p>${esc(KICK.label(f.starts))}</p></div>
      <div class="grow"></div>
      <h2 class="headline">${esc(headline)}</h2>
      <div class="grow"></div>
      <div class="hero" role="img" aria-label="£1 bet on ${esc(main.name)} returns ${money(main.odds)}"><div><span>£1 returns</span></div><b style="font-size:${Math.min(80, Math.floor(380 / figure.length))}px">${figure}</b></div>
      <div class="bets">${others.map(p => pick(p, 'bet', `<span class="n">${esc(p.name)}</span><span class="o">${frac(p.odds)}</span>`, `Bet £1 on ${p.name} at ${frac(p.odds)}`)).join('')}</div>
      <div class="grow"></div>
      ${whose}
      <div class="foot"><div class="price"><b>${frac(main.odds)}</b><span>odds</span></div>
        <div class="rail">${pick(main, `rl ${on ? 'on' : ''}`, `${on ? I.chkfill : I.pound}<span>${on ? 'Placed' : '£1 bet'}</span>`, `Bet £1 on ${main.name} at ${frac(main.odds)}`)}
          <button class="rl ${liked ? 'liked' : ''}" data-act="like" data-fx="${esc(f.id)}" aria-pressed="${liked}">${liked ? I.heartf : I.heart}<span>Like</span></button>
          <button class="rl" data-fy="share" data-id="${esc(f.id)}" data-v="${esc(main.name)}">${I.share}<span>Share</span></button></div></div>
    </article>`;
  };

  /* ---- Slide to confirm ---- */
  const layer = document.createElement('div');
  layer.className = 'qb'; layer.hidden = true;
  $('.device').appendChild(layer);

  function close(){ pending = null; layer.hidden = true; layer.textContent = ''; }
  function ask(id, name){
    const f = open().find(x => x.id === id), p = f?.picks.find(x => x.name === name);
    if (!p) return toast('Betting on that has closed');
    pending = { event: id, selection: name, price: p.odds, key: crypto.randomUUID() };
    layer.innerHTML = `<button class="qbscrim" data-fy="cancel" aria-label="Cancel"></button>
      <div class="qbcard" role="dialog" aria-modal="true" aria-label="Confirm your bet">
        <small>${esc(f.match)}</small><h3>£1 on ${esc(name)}</h3><p>${frac(p.odds)} · returns ${money(p.odds)}</p>
        <div class="slide"><span>Slide to place bet</span>
          <button class="knob" role="slider" aria-label="Slide to place bet" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">›</button></div>
        <button class="closebtn" data-fy="cancel">Cancel</button></div>`;
    layer.hidden = false;
    wire($('.slide', layer), $('.knob', layer));
    $('.knob', layer).focus({ preventScroll: true });
  }

  function wire(track, knob){
    let from = null, at = 0;
    const room = () => track.clientWidth - knob.offsetWidth - 8;
    const move = v => {
      at = Math.max(0, Math.min(1, v));
      knob.style.transform = `translateX(${at * room()}px)`;
      knob.setAttribute('aria-valuenow', Math.round(at * 100));
    };
    const settle = () => { if (at >= .95){ move(1); place(); } else move(0); };
    knob.addEventListener('pointerdown', e => { if (busy) return; from = e.clientX; knob.setPointerCapture(e.pointerId); knob.classList.add('held'); });
    knob.addEventListener('pointermove', e => { if (from != null) move((e.clientX - from) / scaleNow / room()); });
    const up = () => { if (from == null) return; from = null; knob.classList.remove('held'); settle(); };
    knob.addEventListener('pointerup', up);
    knob.addEventListener('pointercancel', () => { from = null; knob.classList.remove('held'); move(0); });
    knob.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'End'){ e.preventDefault(); move(e.key === 'End' ? 1 : at + .25); if (at >= .95) place(); }
      if (e.key === 'ArrowLeft'){ e.preventDefault(); move(at - .25); }
    });
    // a screen reader activates rather than drags
    knob.addEventListener('click', e => { if (e.detail === 0 && confirm('Place this £1 bet?')) place(); });
  }

  async function place(){
    const b = pending; if (!b || busy) return;
    busy = true;
    try {
      // the same key on a retry, so it cannot be charged twice
      await rpc('place_slip', { p_singles: [{ event: b.event, selection: b.selection, price: b.price, stake: STAKE }], p_acca: null, p_key: b.key });
      close(); toast('Bet placed'); await placed(false);
    } catch (e){
      close(); toast(e.message.charAt(0).toUpperCase() + e.message.slice(1));
      if (/price|closed|offered/.test(e.message)) await placed(true).catch(() => {});
    }
    busy = false;
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-fy]'); if (!t) return;
    const { fy, id, v } = t.dataset;
    if (fy === 'pick') ask(id, v);
    if (fy === 'cancel' && !busy) close();
    if (fy === 'share') shareBet({ matchId: id, selection: v });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pending && !busy) close(); });

  const style = document.createElement('style');
  style.textContent = `.fywho{display:flex;align-items:center;gap:12px;margin-bottom:10px;font-size:12px;flex:none}
    .fywho .faces{position:relative;display:flex}.fywho .faces .av{border:2px solid var(--sys-bg);box-sizing:content-box}
    .fywho .faces .av+.av{margin-left:-12px}
    .fywho .faces i{position:absolute;right:-6px;bottom:-3px;display:grid;place-items:center;width:17px;height:17px;border-radius:50%;background:#FDB927;color:#000}
    .fywho .faces i svg{width:11px;height:11px}
    #feed .bets{flex:none}#feed .bets .bet{flex:1}
    .qb{position:absolute;inset:0;z-index:55;display:flex;flex-direction:column;justify-content:flex-end}
    .qb[hidden]{display:none}
    .qbscrim{position:absolute;inset:0;background:rgba(0,0,0,.45)}
    .qbcard{position:relative;background:var(--sys-bg);border-radius:24px 24px 0 0;padding:20px 20px calc(var(--safe-bot) + 12px);text-align:center}
    .qbcard small{font-size:12px;color:var(--label2)}.qbcard h3{font-size:22px;font-weight:900;margin:6px 0 2px}.qbcard p{font-size:14px;margin-bottom:16px}
    .qb .slide{position:relative;height:60px;border-radius:30px;background:rgba(var(--p),.08);user-select:none}
    .qb .slide span{position:absolute;inset:0;display:grid;place-items:center;font-size:13px;font-weight:700;color:var(--label2)}
    .knob{position:absolute;left:4px;top:4px;width:52px;height:52px;border-radius:50%;background:#A6BE47;color:#000;font-size:30px;font-weight:900;touch-action:none;cursor:grab;transition:transform .2s}
    .knob.held{transition:none;cursor:grabbing}
    @media (prefers-reduced-motion:reduce){.knob{transition:none}}`;
  document.head.appendChild(style);
}
