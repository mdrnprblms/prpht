/* Beta only: choosing Mini Games, top left, opens a menu of them. Pick one, or scroll through the lot.
   Loaded after foryou.js and table.js. */
function useMiniMenu({ openTable }) {
  let pick = null; // null: the menu. 'all', or one game
  const LINES = {
    coinFlip: 'Heads or tails',
    multiplier: 'Cash out before it breaks',
    roulette: 'The full table',
    blackjack: 'Beat the dealer',
    farkle: 'Six dice, push your luck',
  };

  const page = document.querySelector('.pager').parentElement;
  const menu = document.createElement('div');
  menu.className = 'mm';
  menu.hidden = true;
  menu.innerHTML =
    Object.entries(GAMES)
      .map(([id, g]) => `<button data-mini="${id}">${GI[id]}<b>${g.title}</b><small>${LINES[id]}</small></button>`)
      .join('') +
    `<button data-mini="liars">${GI.liars}<b>Liar’s Dice</b><small>Bluff a friend</small></button>` +
    '<button class="mm-all" data-mini="all"><b>Scroll through all games</b><small>One after another, like For You</small></button>';
  const back = document.createElement('button');
  back.className = 'mm-back';
  back.hidden = true;
  back.textContent = '‹ All games';
  page.append(menu, back);

  const slots = feedSlots;
  feedSlots = () => (S.sport !== MINI ? slots() : pick === 'all' ? slots() : pick ? [{ game: pick }] : []);

  const draw = renderForYou;
  renderForYou = () => {
    draw();
    const head = document.getElementById('fy-head'),
      mini = S.sport === MINI,
      top = head.offsetTop + head.offsetHeight + 'px';
    menu.hidden = !mini || !!pick;
    back.hidden = !mini || !pick;
    menu.style.top = back.style.top = top;
    page.classList.toggle('mm-in', mini && !!pick);
    if (mini) document.getElementById('feed-empty').hidden = true;
  };

  const show = next => {
    pick = next;
    S.feedVersion++;
    Crash.suspend();
    renderAll();
  };
  menu.addEventListener('click', e => {
    const id = e.target.closest('[data-mini]')?.dataset.mini;
    if (!id) return;
    if (id === 'liars') return H2H.pick('liars'); // no card to scroll to
    show(id);
    if (id === 'roulette') openTable();
  });
  back.addEventListener('click', () => show(null));
  // choosing Mini Games again starts at the menu
  document.addEventListener(
    'change',
    e => {
      if (e.target.dataset?.sel === 'sport') pick = null;
    },
    true,
  );

  const style = document.createElement('style');
  style.textContent = `
    .mm{position:absolute;left:0;right:0;bottom:0;z-index:4;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:max-content;gap:10px;align-content:start;padding:10px 16px 16px}
    .mm button{display:flex;flex-direction:column;align-items:center;gap:6px;min-height:108px;padding:18px 8px 12px;border-radius:18px;background:var(--cell);color:var(--label);text-align:center}
    .mm>button:nth-child(odd):has(+.mm-all){grid-column:1/-1}
    .mm button:active{transform:scale(.97)}
    .mm svg{width:30px;height:30px;color:var(--brand-text)}
    .mm b{font-size:.9412rem}.mm small{font-size:.6471rem;color:var(--label2)}
    .mm .mm-all{grid-column:1/-1;min-height:68px;padding:12px 8px;justify-content:center;background:var(--accent);color:var(--on-accent)}.mm .mm-all small{color:inherit}
    .mm-back{position:absolute;left:12px;z-index:5;min-height:34px;padding:0 12px;border-radius:17px;background:var(--cell);color:var(--brand-text);font-weight:700;font-size:.7647rem}
    .mm-in .card.game .meta{margin-top:42px}.mm-in .card.game{overflow-y:auto}
    .mm[hidden],.mm-back[hidden]{display:none}`;
  document.head.appendChild(style);
}
