/* Beta only: one tarot card a day, face down somewhere near the top of For You. Tap to turn it over. It is yours until
   midnight, and kept on this device. */
import { HOOKS, addActions } from './hooks.js';
import { S } from './state.js';
import { renderAll } from './pages.js';
import { TAROT, dealDay } from './tarot-cards.js';
import { useTilt } from './tilt.js';

const KEY = 'prpht-tarot';

/** @param {{ again?: () => boolean }} [can] again: an admin can deal more than one a day, to look at the cards */
export function useTarot({ again = () => false } = {}) {
  const place = 2 + Math.floor(Math.random() * 4); // how many cards come before it, this visit
  let kept = null,
    dealt = false; // a new card has been asked for this visit
  try {
    kept = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {} // private browsing: a new card each visit
  const keep = next => {
    kept = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };
  const today = () => {
    const day = new Date().toLocaleDateString('en-CA'); // 2027-01-01, by this phone's clock
    if (kept?.day !== day || !TAROT[kept.card]) keep(dealDay(kept, day));
    return kept;
  };

  const slots = HOOKS.feedSlots;
  HOOKS.feedSlots = () => {
    const out = slots();
    if (S.sport !== 'For You' || !out.length) return out;
    // between two bets, so it never sits next to a mini game
    let i = Math.min(place, out.length);
    while (i < out.length && (out[i].game || out[i - 1].game)) i++;
    return [...out.slice(0, i), { game: 'tarot' }, ...out.slice(i)];
  };

  const card = HOOKS.gameCard;
  HOOKS.gameCard = id => {
    if (id !== 'tarot') return card(id);
    const t = today(),
      { name, up, down } = TAROT[t.card],
      title = name + (t.down ? ', reversed' : '');
    return `<article class="card game tarot ${t.turned ? 'up' : ''}">
      <div class="meta"><span class="c-brand b-soft badge">Tarot</span>${
        again()
          ? '<button class="badge tarot-again" data-act="tarot.again">New card</button>'
          : '<span class="mk">One a day</span>'
      }</div>
      <div class="tarot-table"><button class="tarot-card ${dealt ? 'dealt' : ''}" data-key="${t.card}" data-act="tarot.turn" aria-label="${t.turned ? title : 'Turn over your card for today'}">
        <img class="tarot-back" src="../app/cards/back.jpg" alt="" draggable="false">
        <img class="tarot-face ${t.down ? 'down' : ''}" src="../app/cards/${t.card}.jpg" alt="" draggable="false"></button></div>
      <div class="tarot-say" role="status">${
        t.turned
          ? `<h2 class="gtitle" data-key="name">${title}</h2><p class="pitch" data-key="says">${t.down ? down : up}</p>`
          : '<h2 class="gtitle" data-key="ask">Your card for today</h2><p class="pitch" data-key="tap">Tap it to turn it over.</p>'
      }</div></article>`;
  };
  useTilt('.tarot-card');
  addActions('tarot', {
    turn() {
      if (today().turned) return;
      keep({ ...kept, turned: true });
      renderAll();
    },
    again() {
      if (!again()) return;
      const { day } = today();
      dealt = true;
      keep(dealDay({ ...kept, day: '' }, day));
      renderAll();
    },
  });
}
