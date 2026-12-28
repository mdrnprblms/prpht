/* Beta only, loaded last: mini games dealt into the For You feed, and For You opening back at the
   top, where friends’ bets are. */
function useSolo({ rpc, refresh, duels, quick, table }) {
  /* ---- Mini games in the For You feed ---- */
  const MINE = {
    penalty: ['Penalty Shootout', 'Five kicks each. Pick your corners, then your dives.', duels],
    plinko: ['Plinko', 'Three balls through the pegs. Highest total wins.', duels],
    darts: ['Darts 101', 'Race down from 101 in the fewest darts.', duels],
    ...Object.fromEntries(Object.entries(quick.list).map(([id, g]) => [id, [g.title, g.rules, quick]])),
    liars: ['Liar’s Dice', 'Bid on the hidden dice, or call the bluff.', null],
  };
  const FRIENDS_ONLY = ['darts', 'react', 'brag', 'closest', 'liars']; // could be beaten, so no playing the house
  const house = ['coinFlip', 'multiplier', 'roulette', 'blackjack', 'farkle'];
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  // dealt once a visit, so cards stay put while being scrolled
  const deck = shuffle([...house, ...Object.keys(MINE).map(id => 'p-' + id)]);
  const gaps = Array.from({ length: 24 }, () => 3 + Math.floor(Math.random() * 3));

  const slots = feedSlots;
  feedSlots = () => {
    const out = slots();
    if (S.sport !== 'For You') return out;
    const cards = out.filter(s => s.fx);
    if (!cards.length) return out;
    const mixed = [];
    let dealt = 0,
      next = gaps[0];
    cards.forEach((card, i) => {
      mixed.push(card);
      if (i + 1 === next) {
        mixed.push({ game: deck[dealt % deck.length] });
        dealt++;
        next += gaps[dealt % gaps.length];
      }
    });
    if (!dealt) mixed.push({ game: deck[0] });
    return mixed;
  };

  const houseCard = gameCard;
  gameCard = id => {
    if (!id.startsWith('p-')) return houseCard(id);
    const key = id.slice(2),
      [title, pitch] = MINE[key],
      alone = !FRIENDS_ONLY.includes(key);
    return `<article class="card game">
      <div class="meta"><span class="badge" style="color:var(--brand-text);background:#A6BE4726">Mini Game</span><span class="mk">${alone ? 'Computer or a friend' : 'Against a friend'}</span></div>
      <div class="grow"></div><h2 class="gtitle">${title}</h2><p class="pitch">${esc(pitch)}</p><div class="grow"></div>
      <div class="ls-card">${alone ? `<button class="gbtn primary" data-promo="solo" data-v="${key}">Play the computer</button>` : ''}
        <button class="gbtn ${alone ? 'secondary' : 'primary'}" data-promo="friend" data-v="${key}">Challenge a friend</button></div></article>`;
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-promo]');
    if (!t) return;
    const key = t.dataset.v,
      screen = MINE[key][2];
    if (!screen) return H2H.pick('liars');
    return t.dataset.promo === 'solo' ? screen.solo(key) : screen.open(key);
  });

  /* ---- For You opens at the top ---- */
  const top = () => {
    if (S.sport === 'For You') S.feedVersion++;
  };
  const go = goPage;
  goPage = i => {
    if (i === 0 && S.page !== 0) top();
    go(i);
  };
  let left = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      left = Date.now();
      return;
    }
    // back after a while, with nothing open over the feed
    const busyNow = document.querySelector('.ov, .qb:not([hidden])') || document.getElementById('pager').inert;
    if (left && Date.now() - left > 60000 && S.page === 0 && !busyNow) {
      top();
      renderAll();
    }
  });

  const style = document.createElement('style');
  style.textContent = `
    .ls-card{display:flex;flex-direction:column;gap:8px;flex:none}`;
  document.head.appendChild(style);
  renderAll();
}
