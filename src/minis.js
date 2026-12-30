/* Beta only: choosing Mini Games, top left, opens a menu of them. Pick one, or scroll through the lot. */
import { HOOKS, addActions } from './hooks.js';
import { S } from './state.js';
import { MINI } from './helpers.js';
import { renderAll } from './pages.js';
import { Crash, GAMES, GI, H2H } from './games.js';

export function useMiniMenu({ openTable }) {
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
      .map(
        ([id, g]) =>
          `<button data-act="minis.open" data-v="${id}">${GI[id]}<b>${g.title}</b><small>${LINES[id]}</small></button>`,
      )
      .join('') +
    `<button data-act="minis.open" data-v="liars">${GI.liars}<b>Liar’s Dice</b><small>Bluff a friend</small></button>` +
    '<button class="mm-all" data-act="minis.open" data-v="all"><b>Scroll through all games</b><small>One after another, like For You</small></button>';
  const back = document.createElement('button');
  back.className = 'mm-back';
  back.dataset.act = 'minis.menu';
  back.hidden = true;
  back.textContent = '‹ All games';
  page.append(menu, back);

  const slots = HOOKS.feedSlots;
  HOOKS.feedSlots = () => (S.sport !== MINI ? slots() : pick === 'all' ? slots() : pick ? [{ game: pick }] : []);

  const draw = HOOKS.renderForYou;
  HOOKS.renderForYou = () => {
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
  addActions('minis', {
    open({ v: id }) {
      if (id === 'liars') return H2H.pick('liars'); // no card to scroll to
      show(id);
      if (id === 'roulette') openTable();
    },
    menu: () => show(null),
  });
  // choosing Mini Games again starts at the menu
  document.addEventListener(
    'change',
    e => {
      if (e.target.dataset?.sel === 'sport') pick = null;
    },
    true,
  );
}
