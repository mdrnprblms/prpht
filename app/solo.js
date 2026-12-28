/* Beta only, loaded last: Liar's Dice against the computer, mini games dealt into the For You feed,
   and For You opening back at the top, where friends' bets are. */
function useSolo({ rpc, refresh, duels, quick, table }){
  /* ---- Liar's Dice against the computer ---- */
  let box = null, game = null, stake = 100, sel = { q: 2, f: 2 }, busy = false, note = '';
  const STAKES = [50, 100, 200, 500];
  const pounds = p => p < 100 ? p + 'p' : money(p / 100);
  const many = (q, f) => `${q} × ${f}${q === 1 ? '' : 's'}`;
  const row = (dice, face) => `<div class="dice ld-row" role="img" aria-label="${dice.join(', ')}">${
    dice.map(n => `<span class="die ${face && n !== face && n !== 1 ? 'dimmed' : ''}">${dieSVG(n)}</span>`).join('')}</div>`;
  const above = (q, f, bid) => !bid || q > bid.q || (q === bid.q && f > bid.f);
  const main = (act, label, off) => `<button class="gbtn primary" data-ls="${act}" ${off || busy ? 'disabled' : ''}>${label}</button>`;

  // the smallest raise is offered until something else is picked
  function suggest(){
    const b = game?.bid;
    sel = !b ? { q: 2, f: 2 } : b.f < 6 ? { q: b.q, f: b.f + 1 } : { q: Math.min(b.q + 1, 10), f: 2 };
  }

  function body(){
    if (!game) return `<p class="ls-rules">Five dice each, hidden from each other. Take turns bidding how many of a face there are across both hands, or call “Liar!”. Ones are wild.</p>
      <div class="ls-stakes">${STAKES.map(p => `<button data-ls="stake" data-n="${p}" aria-pressed="${stake === p}">${pounds(p)}</button>`).join('')}</div>
      ${main('start', `Play the computer · ${pounds(stake)}`)}
      <button class="gbtn secondary" data-ls="friend">Challenge a friend</button>`;
    const b = game.bid;
    if (game.status !== 'active'){
      const caller = game.i_called ? 'You' : 'The computer';
      return `<p class="ls-big">${game.won ? `You won ${money(game.stake * 2 / 100)}` : 'The computer won'}</p>
        <p class="ls-rules">${caller} called liar on ${many(b.q, b.f)}. There ${game.found === 1 ? 'was' : 'were'} ${game.found}.</p>
        <small>Computer</small>${row(game.their_dice, b.f)}<small>You</small>${row(game.dice, b.f)}
        ${main('again', `Play again · ${pounds(game.stake)}`)}`;
    }
    const ok = above(sel.q, sel.f, b);
    return `<small>Computer</small><div class="dice ld-row" role="img" aria-label="${game.their_total} hidden dice">${'<span class="die ld-hid">?</span>'.repeat(game.their_total)}</div>
      <p class="ls-big">${b ? `${b.mine ? 'You' : 'Computer'} bid ${many(b.q, b.f)}` : 'Your bid opens the round'}</p>
      <small>Your dice</small>${row(game.dice)}
      <div class="ld-q"><button data-ls="less" aria-label="Fewer" ${sel.q <= Math.max(1, b?.q ?? 1) ? 'disabled' : ''}>−</button><b>${sel.q} dice</b><button data-ls="more" aria-label="More" ${sel.q >= 10 ? 'disabled' : ''}>+</button></div>
      <div class="dice">${[2, 3, 4, 5, 6].map(n => `<button class="die" data-ls="face" data-n="${n}" aria-label="${n}s" aria-pressed="${sel.f === n}">${dieSVG(n)}</button>`).join('')}</div>
      <div class="ld-go">${main('bid', `Bid ${many(sel.q, sel.f)}`, !ok)}${b ? main('call', 'Liar!') : ''}</div>`;
  }

  function paint(){
    if (!box) return;
    box.querySelector('.ls-body').innerHTML = body() + (note ? `<p class="fault" role="alert">${esc(note)}</p>` : '');
    box.querySelector('.ls-head span').textContent = money(S.balance);
  }

  // a repeat after a lost reply carries the same key or move count, so nothing happens twice
  async function call(fn, args){
    try { return await rpc(fn, args); }
    catch (e){ if (!(e instanceof TypeError)) throw e; await sleep(800); return rpc(fn, args); }
  }
  async function act(work){
    if (busy) return;
    busy = true; note = ''; paint();
    try {
      game = await work(); suggest();
      await refresh(); renderBalances();
    } catch (e){ note = /insufficient/.test(e.message) ? 'Not enough balance' : e instanceof TypeError ? 'No connection. Try again.' : cap(e.message); }
    busy = false; paint();
  }
  const start = amount => act(() => call('liar_solo_start', { p_stake: amount, p_key: crypto.randomUUID() }));
  const play = (q, f) => act(() => call('liar_solo_play', { p_id: game.id, p_q: q, p_f: f, p_step: game.step }));

  function close(){ box?.remove(); box = null; game = null; note = ''; }

  window.openLiars = () => {
    if (box) return;
    box = document.createElement('div');
    box.className = 'ov ls'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Liar’s Dice');
    box.innerHTML = '<div class="ls-head"><button data-ls="close">Done</button><b>Liar’s Dice</b><span></span></div><div class="ls-body"></div>';
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-ls]'); if (!t || t.disabled) return;
      const what = t.dataset.ls;
      if (what === 'close') return close();
      if (what === 'friend'){ close(); return H2H.pick('liars'); }
      if (busy) return;
      if (what === 'stake'){ stake = +t.dataset.n; return paint(); }
      if (what === 'start') return start(stake);
      if (what === 'again') return start(game.stake);
      if (what === 'bid') return play(sel.q, sel.f);
      if (what === 'call') return play(null, null);
      if (what === 'face') sel.f = +t.dataset.n; else sel.q += what === 'more' ? 1 : -1;
      paint();
    });
    document.querySelector('#sheets').parentElement.appendChild(box);
    paint();
    // carry on with a round left part way through
    rpc('liar_solo_open').then(open => { if (box && open && !game){ game = open; suggest(); paint(); } }).catch(() => {});
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  /* ---- Mini games in the For You feed ---- */
  const MINE = {
    penalty: ['Penalty Shootout', 'Five kicks each. Pick your corners, then your dives.', duels],
    plinko: ['Plinko', 'Three balls through the pegs. Highest total wins.', duels],
    darts: ['Darts 101', 'Race down from 101 in the fewest darts.', duels],
    ...Object.fromEntries(Object.entries(quick.list).map(([id, g]) => [id, [g.title, g.rules, quick]])),
    liars: ['Liar’s Dice', 'Bid on the hidden dice, or call the bluff.', null],
  };
  const FRIENDS_ONLY = ['darts', 'react'];      // timed on the phone, so no playing the house
  const house = ['coinFlip', 'multiplier', 'roulette', 'blackjack', 'farkle'];
  const shuffle = list => { for (let i = list.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  // dealt once a visit, so cards stay put while being scrolled
  const deck = shuffle([...house, ...Object.keys(MINE).map(id => 'p-' + id)]);
  const gaps = Array.from({ length: 24 }, () => 3 + Math.floor(Math.random() * 3));

  const slots = feedSlots;
  feedSlots = () => {
    const out = slots();
    if (S.sport !== 'For You') return out;
    const cards = out.filter(s => s.fx);
    if (!cards.length) return out;
    const mixed = []; let dealt = 0, next = gaps[0];
    cards.forEach((card, i) => {
      mixed.push(card);
      if (i + 1 === next){ mixed.push({ game: deck[dealt % deck.length] }); dealt++; next += gaps[dealt % gaps.length]; }
    });
    if (!dealt) mixed.push({ game: deck[0] });
    return mixed;
  };

  const houseCard = gameCard;
  gameCard = id => {
    if (!id.startsWith('p-')) return houseCard(id);
    const key = id.slice(2), [title, pitch] = MINE[key], alone = !FRIENDS_ONLY.includes(key);
    return `<article class="card game">
      <div class="meta"><span class="badge" style="color:var(--brand-text);background:#A6BE4726">Mini Game</span><span class="mk">${alone ? 'Computer or a friend' : 'Against a friend'}</span></div>
      <div class="grow"></div><h2 class="gtitle">${title}</h2><p class="pitch">${esc(pitch)}</p><div class="grow"></div>
      <div class="ls-card">${alone ? `<button class="gbtn primary" data-promo="solo" data-v="${key}">Play the computer</button>` : ''}
        <button class="gbtn ${alone ? 'secondary' : 'primary'}" data-promo="friend" data-v="${key}">Challenge a friend</button></div></article>`;
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-promo]'); if (!t) return;
    const key = t.dataset.v, screen = MINE[key][2];
    if (!screen) return t.dataset.promo === 'solo' ? openLiars() : H2H.pick('liars');
    return t.dataset.promo === 'solo' ? screen.solo(key) : screen.open(key);
  });

  /* ---- For You opens at the top ---- */
  const top = () => { if (S.sport === 'For You') S.feedVersion++; };
  const go = goPage;
  goPage = i => { if (i === 0 && S.page !== 0) top(); go(i); };
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden){ left = Date.now(); return; }
    // back after a while, with nothing open over the feed
    const busyNow = document.querySelector('.ov, .qb:not([hidden])') || document.getElementById('pager').inert;
    if (left && Date.now() - left > 60000 && S.page === 0 && !busyNow){ top(); renderAll(); }
  });

  const style = document.createElement('style');
  style.textContent = `
    .ls-card{display:flex;flex-direction:column;gap:8px;flex:none}
    .ls{z-index:40;display:flex;flex-direction:column;background:var(--sys-bg,var(--bg));color:var(--label);padding-top:var(--safe-top);padding-bottom:var(--safe-bot)}
    .ls-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:4px 16px}
    .ls-head button{justify-self:start;min-height:44px;min-width:44px;color:var(--brand-text);font-weight:700}
    .ls-head span{justify-self:end;font-weight:900}
    .ls-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;padding:8px 16px 20px;text-align:center;width:100%;max-width:440px;margin:0 auto}
    .ls-body>*{flex:none;margin:0}.ls-body small{color:var(--label2);font-size:.6471rem;font-weight:700}
    .ls-rules{font-size:.7647rem;line-height:1.5;color:var(--label2)}
    .ls-big{font-weight:900;font-size:1.0588rem}
    .ls-stakes{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .ls-stakes button{min-height:44px;border-radius:12px;background:var(--cell);font-weight:900}
    .ls-stakes button[aria-pressed=true]{background:var(--accent);color:var(--on-accent)}
    .ls .ld-go .gbtn{flex:1;width:auto}`;
  document.head.appendChild(style);
  renderAll();
}
