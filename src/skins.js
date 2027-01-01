/* What the backs of the cards and the dice look like, in every game that has them. The choice is kept on this device and
   put on the page as custom properties: --back, --card-edge, --die-bg, --die-flat (for Farkle's table view),
   --die-ink and --die-edge. */
import { HOOKS, addActions } from './hooks.js';
import { SHEETS, formSec, openSheet } from './sheets.js';
import { renderAll } from './pages.js';

const LOGO =
  'M7.67,11.14c2.96,1.52,4.24,5.57,7.62,7.39,2.71,1.57,5.93,1.19,8.8.06,5.27-2.28,10.23-3,15,.92,5.97,4.84,8.64,13.7,6.29,21.06-1.48,4.55-4.76,8.07-8.35,11.74-2.22,2.21-4.57,4.55-7.42,5.86-3.67,2.03-8.84-.17-10.98,3.69-1.45,2.55-1.83,5.74-3.7,8.33-2.64,3.63-6.36,4.47-6.91-1.04-.43-2.99.07-7.15-.74-9.71-.78-3.39-4.12-3.54-6.43-5.19-1.75-1.65-.48-3.87,1-5.68,1.61-1.96,3.6-3.71,4.94-5.87,2.22-3.49,2.3-7.94,1.21-12.02-.97-3.9-4.07-6.88-5.46-10.56-1.31-2.93.14-7.33,2.64-8.75.74-.45,1.63-.6,2.44-.26l.06.03ZM21.07,26.19c-4.58,1.23-4.72,7.09-4.72,11.24.05,3.03,0,6.34,1.78,8.83,2.55,3.28,8.17,4.38,11.99,3.59,5.27-1.21,7.4-7.49,6.24-12.33-1.39-6.48-8.41-12.81-15.19-11.36l-.1.03Z M94.13,3.16c2.96,1.52,4.24,5.57,7.62,7.39,2.71,1.57,5.93,1.19,8.8.06,5.27-2.28,10.23-3,15,.92,5.97,4.84,8.64,13.7,6.29,21.06-1.48,4.55-4.76,8.07-8.35,11.74-2.22,2.21-4.57,4.55-7.42,5.86-3.67,2.03-8.84-.17-10.98,3.69-1.45,2.55-1.83,5.74-3.7,8.33-2.64,3.63-6.36,4.47-6.91-1.04-.43-2.99.07-7.15-.74-9.71-.78-3.39-4.12-3.54-6.43-5.19-1.75-1.65-.48-3.87,1-5.68,1.61-1.96,3.6-3.71,4.94-5.87,2.22-3.49,2.3-7.94,1.21-12.02-.97-3.9-4.07-6.88-5.46-10.56-1.31-2.93.14-7.33,2.64-8.75.74-.45,1.63-.6,2.44-.26l.06.03ZM107.53,18.2c-4.58,1.23-4.72,7.09-4.72,11.24.05,3.03,0,6.34,1.78,8.83,2.55,3.28,8.17,4.38,11.99,3.59,5.27-1.21,7.4-7.49,6.24-12.33-1.39-6.48-8.41-12.81-15.19-11.36l-.1.03Z M76.36,26.52c-2.16-2.9-6.88-3.62-10.53-3.22-3.24.31-5.18,3.19-5.55,6.25-.69,4.48-.5,9.81,2.16,13.54,1.52,2.49,4.9,4.59,4.12,7.79-.88,2.99-5.17,4.83-8.37,4.58-3.78-.25-9.27-2.17-9.49-6.56.03-2.81,1.87-5.5,2.46-9.34.57-3.74.37-7.93-1.25-11.36-1.36-3.44-5.98-6.03-3.93-9.95,1.42-2.57,5.42-3.79,8.42-3.11,2.06.34,4.05,1.14,6.13,1.44.77.12,1.54.17,2.32.14,3.42-.07,7.12-2.01,10.69-2.45,3.39-.45,6.88.34,10.07,1.45,9.56,3.47,5.17,7.42,1.09,13.8-1.46,2.35-2.02,5.26-3.08,7.73-1.26,2.93-3.34,1.84-4-.69-1-3.28.53-7.14-1.19-9.96l-.05-.08Z M176.21,33.13c-2.25-1.92,6.48-5.78,9.25-8.54,1.65-1.39,3.16-3.03,4.61-4.59,1.61-1.63,4.32-5.03,6.03-1.98,1.69,3.73,1.88,7.54,6.96,7.99,3.44.71,12.76-1.38,13.11,3.53-.15,2.93-5.08,4.57-8.11,4.76-3.4.44-7.51-.01-9.9,2.84-2.15,2.97-1.75,9.32-1.6,13.31.19,4.64,3.39,8.02,8.45,8.14,2.41.17,5.68-.25,7.84.04,3.11.3,2.43,3.41,1.2,5.34-1.09,1.78-2.78,3.31-4.7,4.19-4.59,2.06-9.55.42-14.54-.5-3.49-.98-9.84-1.52-10.04-6.06-.06-2.32,1.71-5.2,2.26-9.11.32-2.23.3-4.48.31-6.74-.09-2.96.31-6.36-1.17-8.8-2.08-3.12-7.45-2.04-9.91-3.77l-.05-.04Z M148.02,14c1.57.99,4.02.94,6.79.65,5.68-.69,12.47-.36,16.7,3.93,3.6,4.36.8,9.22.77,15.05-.04,1.08-.05,2.15-.04,3.23-.03,6.73,1.96,13.14-2.69,18.61-1.6,1.74-4.49,4.23-6.78,2.73-2.11-2.44-.81-5.65-.19-9.86,1.05-6.01,1.04-12.9-.31-18.68-1.74-7.11-12.42-8.95-15.56-2.18-.84,1.85-1.21,3.96-1.17,6.01.06,4.67,3.09,8.1,3.23,12.41-.25,6.36-10.91,5.2-13.07.69-1.57-2.9-.43-6.59.26-9.85.36-1.67.61-3.36.77-5.07.43-4.64.13-9.45-1.21-13.94-.86-3.04-2.35-6-2.67-8.24-.76-5.05,5.28-6.83,9.13-8.21,3.32-1.1,7.91-2.25,10.59-.08,1.18.94,1.61,2.33-.03,3.15-1.29.75-3.43,1.14-4.7,2.33-2.07,1.78-2.42,5.69.09,7.25l.07.04Z';
/* A back is drawn 100 by 141. `logo` is 216 by 73 before it is scaled. */
const logo = (colour, width) =>
  `<path fill="${colour}" transform="translate(${50 - width / 2} ${70.5 - width * 0.169}) scale(${width / 216.17})" d="${LOGO}"/>`;
const back = (base, tile, over) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 141" preserveAspectRatio="none"><defs>${tile}</defs><path fill="${base}" d="M0 0h100v141H0z"/>${over}</svg>`,
  )}") center / 100% 100% ${base}`;
const tile = (w, h, art, turn = 0) =>
  `<pattern id="p" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="rotate(${turn})">${art}</pattern>`;
const frame = (inset, colour, width, fill = 'none', round = 7) =>
  `<rect x="${inset}" y="${inset}" width="${100 - 2 * inset}" height="${141 - 2 * inset}" rx="${round}" fill="${fill}" stroke="${colour}" stroke-width="${width}"/>`;
/* The old casino kind: a white border round a lattice, with a medallion in the middle. */
const classic = colour =>
  back(
    '#fbfaf5',
    tile(
      10,
      10,
      `<path fill="${colour}" d="M0 0h10v10H0z"/><path stroke="#fbfaf5" stroke-width="1.6" d="M0 0h10M0 0v10"/><circle cx="5" cy="5" r="1.5" fill="#fbfaf5"/>`,
      45,
    ),
    frame(8, colour, 2.5, 'url(#p)', 5) +
      `<circle cx="50" cy="70.5" r="19" fill="#fbfaf5"/><circle cx="50" cy="70.5" r="16" fill="${colour}"/><path fill="#fbfaf5" d="M50 58l9 12.5-9 12.5-9-12.5z"/>`,
  );
const GOLD = '#e3b64f';

const FOUNDERS = 'founders';
const CARDS = {
  prpht: {
    name: 'prpht',
    back: back(
      '#a6be47',
      tile(8, 8, '<path fill="#3e5210" fill-opacity=".2" d="M0 0h3v8H0z"/>', 45),
      '<path fill="url(#p)" d="M0 0h100v141H0z"/>' + frame(7, '#3e5210', 2) + logo('#3e5210', 72),
    ),
  },
  [FOUNDERS]: {
    name: 'Founders',
    edge: GOLD,
    back: back(
      '#15130c',
      tile(
        12,
        12,
        `<path fill="none" stroke="${GOLD}" stroke-opacity=".5" d="M0 0h12v12"/><path fill="${GOLD}" d="M5 6l1-1 1 1-1 1z"/>`,
        45,
      ),
      frame(4, GOLD, 2.5) +
        frame(9, GOLD, 1, 'url(#p)', 4) +
        `<path fill="#15130c" stroke="${GOLD}" stroke-width="2" d="M50 36l45 34.5-45 34.5L5 70.5z"/>` +
        logo(GOLD, 58),
    ),
  },
  red: { name: 'Classic red', back: classic('#b3202a') },
  blue: { name: 'Classic blue', back: classic('#1f4690') },
  pinstripe: {
    name: 'Pinstripe',
    back: back(
      '#17181c',
      tile(6, 6, '<path fill="#fff" fill-opacity=".45" d="M0 0h1v6H0z"/>'),
      '<path fill="url(#p)" d="M0 0h100v141H0z"/>' +
        frame(7, '#fff', 1.5) +
        '<circle cx="50" cy="70.5" r="21" fill="#17181c" stroke="#fff" stroke-width="1.5"/><path fill="#fff" d="M50 56c4 7 13 10 13 18a6.5 6.5 0 0 1-11 4.5c0 3 1.5 5 3.500 6.5h-11c2-1.5 3.500-3.500 3.500-6.5a6.5 6.5 0 0 1-11-4.5c0-8 9-11 13-18z"/>',
    ),
  },
  scales: {
    name: 'Emerald',
    back: back(
      '#0d5a45',
      tile(
        20,
        20,
        '<g fill="none" stroke="#e9dfc0" stroke-opacity=".75"><path d="M0 0a10 10 0 0 0 20 0M4 0a6 6 0 0 0 12 0M-10 10a10 10 0 0 0 20 0a10 10 0 0 0 20 0M-6 10a6 6 0 0 0 12 0M14 10a6 6 0 0 0 12 0"/></g>',
      ),
      '<path fill="url(#p)" d="M0 0h100v141H0z"/>' + frame(5, '#e9dfc0', 3),
    ),
  },
};
const DICE = {
  plain: { name: 'Plain' },
  [FOUNDERS]: {
    name: 'Founders',
    bg: 'linear-gradient(145deg, #35301f, #0f0d08 65%)',
    flat: '#1f1b10',
    ink: GOLD,
    edge: GOLD,
  },
  red: {
    name: 'Casino red',
    bg: 'linear-gradient(145deg, #e2454b, #9c1019)',
    flat: '#c62a33',
    ink: '#fff',
    edge: '#7d0b13',
  },
  ivory: {
    name: 'Ivory',
    bg: 'linear-gradient(145deg, #fbf4e0, #e2d1a6)',
    flat: '#f0e4c4',
    ink: '#33210f',
    edge: '#c9b688',
  },
  midnight: {
    name: 'Midnight',
    bg: 'linear-gradient(145deg, #2f4a8c, #101c42)',
    flat: '#233a73',
    ink: '#fff',
    edge: '#4a66ab',
  },
  marble: {
    name: 'Marble',
    bg: 'linear-gradient(118deg, transparent 30%, #8a8f9866 33%, transparent 38% 60%, #8a8f9855 63%, transparent 66%), linear-gradient(60deg, transparent 44%, #8a8f9844 47%, transparent 50%), #f4f4f2',
    flat: '#e6e7e6',
    ink: '#23262b',
    edge: '#c3c5c8',
  },
};

const KEY = 'prpht-skins',
  TOLD = 'prpht-founders-told';
const stored = key => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {} // private browsing: it lasts until the app is closed
};

let worn = { card: 'prpht', die: 'plain' },
  founder = false; // the founders set is only for people testing the beta
const allowed = (all, id) => Object.hasOwn(all, id) && (founder || id !== FOUNDERS);

const cardStyle = c => ({ '--back': c.back, '--card-edge': c.edge });
const dieStyle = d => ({ '--die-bg': d.bg, '--die-flat': d.flat, '--die-ink': d.ink, '--die-edge': d.edge });
function wear(next, keep = true) {
  worn = { ...worn, ...next };
  const style = document.documentElement.style;
  for (const [name, value] of Object.entries({ ...cardStyle(CARDS[worn.card]), ...dieStyle(DICE[worn.die]) }))
    if (value) style.setProperty(name, value);
    else style.removeProperty(name);
  if (keep) store(KEY, worn);
}

/* Pictures of a skin, whichever is being worn. */
const inline = style =>
  Object.entries(style)
    .map(([name, value]) => `${name}:${(value || 'initial').replaceAll('"', "'")}`)
    .join(';');
const PIPS = [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]]; // prettier-ignore
const cardArt = id => `<span class="skcard" style="${inline(cardStyle(CARDS[id]))}"></span>`;
const FIVE = `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</svg>`;
const dieArt = id => `<span class="die" style="${inline(dieStyle(DICE[id]))}">${FIVE}</span>`;

/* The two rows of choices, for the account page. */
const row = (label, kind, all, art) =>
  `<div class="skins" role="radiogroup" aria-label="${label}">${Object.keys(all)
    .filter(id => allowed(all, id))
    .map(
      id =>
        `<button role="radio" aria-checked="${worn[kind] === id}" data-act="skins.${kind}" data-v="${id}">${art(id)}<span>${all[id].name}</span></button>`,
    )
    .join('')}</div>`;
const diceRow = () => row('Dice', 'die', DICE, dieArt);
const ONLY_YOU = 'Only you see these. They are kept on this device.';
export const skinSection = () =>
  formSec('Cards and dice', row('Card backs', 'card', CARDS, cardArt) + diceRow(), ONLY_YOU);

/* A die to tap in each game played with dice, to change them without leaving the game: beside its leaderboard button,
   and at the top of a match against a friend. */
const DICE_GAMES = ['farkle', 'liars', 'dice'];
export const diceButton = game =>
  DICE_GAMES.includes(game)
    ? `<button class="rank-b dice-b" data-act="dice.open" aria-label="Change your dice"><span class="die">${FIVE}</span></button>`
    : '';
export function useDicePicker() {
  SHEETS.dice = {
    title: 'Your dice',
    right: 'Done',
    label: 'Your dice',
    cls: 'half',
    body: () => formSec('', diceRow(), ONLY_YOU),
  };
  addActions('dice', { open: () => openSheet('dice') });
  const button = HOOKS.boardButton;
  HOOKS.boardButton = game => diceButton(game) + button(game);
}

export function useSkins({ founders = false } = {}) {
  founder = founders;
  const had = stored(KEY) || {};
  wear(
    {
      card: allowed(CARDS, had.card) ? had.card : 'prpht',
      die: allowed(DICE, had.die) ? had.die : 'plain',
    },
    false,
  );
  const pick = kind => d => {
    wear({ [kind]: d.v });
    renderAll();
  };
  addActions('skins', { card: pick('card'), die: pick('die') });
}

/* Tells each founding tester about their set, once. */
export async function announceFounders(ask, toast) {
  if (stored(TOLD)) return;
  const yes = await ask({
    art: `<div class="fnd" aria-hidden="true">${cardArt(FOUNDERS).repeat(3)}${dieArt(FOUNDERS).repeat(2)}</div>`,
    title: 'Your founders set is here',
    text: 'Black and gold cards and dice, only for founding testers. Thank you for testing the beta.',
    action: 'Use it now',
    cancel: 'Not now',
  });
  store(TOLD, true);
  if (yes) {
    wear({ card: FOUNDERS, die: FOUNDERS });
    renderAll();
  }
  toast(yes ? 'Founders set on. Change it in Account.' : 'It is in Account, under Cards and dice.');
}
