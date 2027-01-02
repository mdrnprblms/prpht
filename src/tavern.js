/* Beta only, on trial: Farkle seen across a table, drawn as a woodcut, dark or light, with a goblet, the dice where they land, and whoever you are
   playing sat opposite. It is another view of the same game: the models in games.js and server-matches.js still play
   it, and the taps are the same ones. Opened from a button on the ordinary screens. The other games' tables are in
   tavern-games.js. */
import { money, STAKE } from './rules.js';
import { HOOKS, addActions } from './hooks.js';
import { esc, isDark } from './helpers.js';
import { Bank, Farkle, GAME_VIEWS, H2H, renderGames } from './games.js';
import { avatar } from './page-foryou.js';
import { GameWindow } from './window.js';
import { Background } from './background.js';
import { Social } from './server-social.js';
import { FIGURE, HALF, GOBLET, PROPHET, SKULL, woodDie } from './tavern-art.js';
import { flyCrow, useTableGames } from './tavern-games.js';
import { layCoin } from './tavern-flip.js';

/* What the table remembers between drawings, which the game itself does not: which throw this is, and what was kept. */
const tables = new Map();
function remember(id, m) {
  let t = tables.get(id);
  if (!t) tables.set(id, (t = { n: 0, ids: '', faces: '', kept: [], selected: [], setAside: 0 }));
  const ids = m.dice.map(d => d.id).join(),
    faces = m.dice.map(d => d.face).join();
  if (ids !== t.ids) {
    // the same faces again, not rolling, is the server's copy of the throw already on the table
    if (m.tumbling || faces !== t.faces) {
      if (m.setAside > t.setAside && m.dice.length < 6) t.kept = [...t.kept, ...t.selected];
      else if (m.phase === 'choosing') t.kept = [];
      t.n++;
      t.setAside = m.setAside;
      t.selected = [];
    }
    t.ids = ids;
  }
  if (!m.tumbling) {
    t.faces = faces;
    if (m.phase === 'choosing') t.selected = [...m.selection].map(i => m.dice[i]?.face).filter(Boolean);
    if (!m.dice.length) t.kept = [];
  }
  return t;
}

/* A number between 0 and 1 that stays the same for the same throw and die. */
const luck = (a, b) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const CELLS = [
  [22, 36],
  [48, 30],
  [75, 38],
  [27, 62],
  [53, 58],
  [77, 64],
];
/* Scattered, but never on top of one another: a spot each, nudged and turned. */
function place(throwNo, i) {
  const order = CELLS.map((_, k) => k).sort((a, b) => luck(throwNo, a) - luck(throwNo, b)),
    [x, y] = CELLS[order[i]];
  return `--x:${(x + luck(throwNo, i + 10) * 7 - 3.5).toFixed(1)}%;--y:${(y + luck(throwNo, i + 20) * 8 - 4).toFixed(1)}%;--r:${Math.round(luck(throwNo, i + 30) * 50 - 25)}deg`;
}

const die = (face, cls = '') => `<span class="tv-mini ${cls}">${woodDie(face)}</span>`;
const count = n => n.toLocaleString('en-GB');

/* The House has two faces. Tapping it changes between them, and this device remembers. */
const FACE = 'prpht-house',
  faces = { skull: SKULL, prophet: PROPHET };
let houseFace = 'skull';
try {
  if (localStorage.getItem(FACE) === 'prophet') houseFace = 'prophet';
} catch {} // private browsing: it lasts until the app is closed

/* The woodcut is bone on black or black on bone: as the rest of the app is, until the button says otherwise. */
const SHADE = 'prpht-woodcut';
let shade = '';
try {
  shade = localStorage.getItem(SHADE) || '';
} catch {}
const isLight = () => (shade ? shade === 'light' : !isDark());

/* ---- What every table has: somebody across it, the board, then the words and buttons under it ---- */
export const seat = ({ name, face = '', say = '' }) =>
  `<button class="tv-shade" data-key="shade" data-act="tavern.shade" aria-label="${isLight() ? 'Dark' : 'Light'} table">${HALF}</button>
    <div class="tv-opp" data-key="opp">${FIGURE}${face ? `<span class="tv-face">${face}</span>` : `<button class="tv-face" data-act="tavern.face" aria-label="Change the face of the House">${faces[houseFace]}</button>`}
      <span class="tv-name">${esc(name)}</span>${say ? `<span class="tv-bubble">${esc(say)}</span>` : ''}</div>`;
export const board = (inner, cls = '') => `<div class="tv-table ${cls}" data-key="table">${inner}</div>`;
export const words = (score, say) =>
  `<dl class="tv-score" data-key="score">${score.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p class="tv-say" data-key="say" aria-live="polite">${esc(say || '')}</p>`;
/* A button that calls the game's own model, as the ordinary screens do. */
export const press = (g, a, label, ok, cls = '', v = '') =>
  `<button class="tv-btn ${cls}" data-act="g" data-g="${g}" data-a="${a}" data-v="${v}" ${ok ? '' : 'disabled'}>${label}</button>`;
export const friend = match => ({ name: match.with_name, face: avatar(match.with_name, 56) });

/* `who` is { name, face, say, throwDice, goal, mine, theirs, live, note }. */
function table(id, g, m, who) {
  const t = remember(id, m),
    rolling = m.tumbling || m.phase === 'committing',
    // waiting for the server: the last throw goes back in the cup
    gathering = m.tumbling && m.dice.map(d => d.face).join() === t.faces,
    choosing = m.phase === 'choosing' && who.live;
  const dice = m.dice
    .map(
      (d, i) =>
        `<button class="tv-die${gathering ? ' gather' : ''}" data-key="t${t.n}-${i}" style="${place(t.n, i)}" data-act="g" data-g="${g}" data-a="toggle" data-v="${i}" aria-pressed="${m.selection.has(i)}" aria-label="Die showing ${d.face}" ${!choosing || m.tumbling ? 'disabled' : ''}>${woodDie(d.face)}</button>`,
    )
    .join('');
  const say = !who.live
    ? who.note
    : m.phase === 'idle'
      ? who.idle || 'Your throw.'
      : m.phase === 'committing'
        ? 'The cup rattles…'
        : m.phase === 'farkled'
          ? 'Nothing in that throw scored.'
          : m.phase === 'banked'
            ? `Banked ${count(m.points)}.`
            : m.tumbling
              ? 'Rolling…'
              : m.selectionScore == null
                ? m.selection.size
                  ? 'Every die you keep has to score.'
                  : 'Tap the dice to keep.'
                : m.hot
                  ? 'All six scored. Throw the lot again.'
                  : `${count(m.total)} this turn.`;
  const button = (a, label, ok, cls = '') => press(g, a, label, ok, cls);
  const controls = !who.live
    ? ''
    : m.phase === 'choosing'
      ? `${button('takeAll', 'Take scorers', !m.tumbling, 'plain')}${button('act', m.hot ? 'Throw six' : 'Throw on', m.canAct)}${button('bank', m.match ? `Bank ${count(m.total)}` : `Bank ${money(m.bankValue)}`, m.canAct, 'bank')}`
      : m.match
        ? m.phase === 'idle' || m.phase === 'committing'
          ? button('act', 'Throw', m.phase === 'idle')
          : ''
        : button(
            'act',
            m.phase === 'idle' || m.phase === 'committing' ? `Throw for ${money(STAKE)}` : 'Throw again',
            m.phase !== 'committing' && !m.tumbling && Bank.can(),
          );
  const score = [
    who.goal ? ['Goal', count(who.goal)] : null,
    ['You', who.mine],
    ['Them', who.theirs],
    ['Turn', count(m.setAside)],
    ['Picked', m.selectionScore ? count(m.selectionScore) : '–'],
  ].filter(x => x && x[1] !== undefined);
  return `${seat(who)}
    ${board(`
      <div class="tv-theirs" data-key="theirs">${(who.throwDice || []).map(f => die(f)).join('')}</div>
      ${m.phase === 'farkled' ? '<p class="tv-call" data-key="call" role="alert">You farkled!</p>' : ''}
      <div class="tv-dice" data-key="dice">${dice}</div>
      <div class="tv-kept" data-key="kept" aria-label="Kept this turn">${t.kept.map(f => die(f)).join('')}</div>
      <span class="tv-cup${rolling ? ' shake' : ''}" data-key="cup">${GOBLET}</span>`)}
    ${words(score, m.note || say)}
    <div class="tv-controls" data-key="controls">${controls}</div>
    <p class="tv-rules" data-key="rules"><button class="gb" data-act="g" data-g="${g}" data-a="scores" data-v="">Scoring</button></p>`;
}

/* By the name of its view, without the "tavern-": what the window says, and whose leaderboard it has. */
const TITLES = {
  farkle: ['Farkle', 'farkle'],
  h2h: ['Farkle', 'farkle'],
  coinFlip: ['Coin Flip', 'coinFlip'],
  multiplier: ['Multiplier', 'multiplier'],
  roulette: ['Roulette', 'roulette'],
  blackjack: ['Blackjack', 'blackjack'],
  'h2h-blackjack': ['Blackjack', 'blackjack'],
  'h2h-liars': ['Liar’s Dice', 'liars'],
};

/* The app's own clouds, moved under the table while it is open and put back after. */
function borrowClouds(el) {
  const bg = document.getElementById('bg'),
    home = bg.parentElement,
    next = bg.nextSibling;
  el.prepend(bg);
  Background.paint(performance.now());
  return () => home.insertBefore(bg, next);
}

/* ---- The games with a window of their own (quick.js, duels.js, golf.js): the same table, put on and taken off where they
   are. Each calls dress after it draws and undress as it closes. ---- */
const SKIN = 'prpht-table-games';
let wood = false;
try {
  wood = localStorage.getItem(SKIN) === 'on';
} catch {}
export const atTable = () => wood;
export const woodLight = () => isLight();
const worn = new Map(); // window -> { body, who, changed, giveBack }

function wear(el, w) {
  let way = el.querySelector('.tv-way');
  if (!way) {
    el.querySelector('.gw-head').insertAdjacentHTML(
      'afterend',
      '<button class="tv-open tv-way" data-act="tavern.dress"></button>',
    );
    way = el.querySelector('.tv-way');
  }
  way.innerHTML = wood ? 'Ordinary view' : 'Table view <em>trial</em>';
  el.classList.toggle('tavern', wood);
  el.classList.toggle('wood', wood);
  el.classList.toggle('light', wood && isLight());
  el.querySelector('.tv-seat')?.remove();
  if (wood) {
    w.giveBack ??= borrowClouds(el);
    if (w.who) w.body.insertAdjacentHTML('afterbegin', `<div class="tv tv-seat">${seat(w.who)}</div>`);
  } else {
    w.giveBack?.();
    w.giveBack = null;
  }
  Background.paint(performance.now());
}
/* `who` is who sits opposite, or null for nobody. `changed` draws the game again after the look is switched. */
export function dress(el, { body = null, who = null, changed = () => {} }) {
  const w = worn.get(el) || { giveBack: null };
  worn.set(el, Object.assign(w, { body, who, changed }));
  wear(el, w);
}
export function undress(el) {
  worn.get(el)?.giveBack?.();
  worn.delete(el);
}
function redress() {
  for (const [el, w] of [...worn]) {
    wear(el, w);
    w.changed();
  }
}

export function useTavern() {
  useTableGames();
  GAME_VIEWS['tavern-farkle'] = () => {
    const m = Farkle;
    const say =
      m.phase === 'farkled'
        ? 'Hard luck.'
        : m.phase === 'banked'
          ? 'Wisely done.'
          : m.hot
            ? 'Lucky hand.'
            : m.phase === 'idle'
              ? 'Sit. Throw when ready.'
              : '';
    return table('solo', 'farkle', m, { name: 'The House', say, live: true });
  };
  GAME_VIEWS['tavern-h2h'] = () => {
    const match = H2H.open,
      m = H2H.farkle;
    if (!match || match.game !== 'farkle' || !m) return '';
    const long = match.target > 0,
      last = match.last,
      theirs = last && !last.mine ? last : null,
      live = match.status === 'active' && (!long || match.my_turn || m.phase !== 'idle');
    return table(match.id, 'h2hF', m, {
      ...friend(match),
      say: theirs ? (theirs.points ? `I banked ${count(theirs.points)}.` : 'I farkled.') : '',
      throwDice: theirs?.dice,
      goal: match.target,
      mine: long ? count(match.total) : undefined,
      theirs: long ? count(match.their_total) : match.their_score == null ? '–' : count(match.their_score),
      live,
      note: Social.state(match),
      idle: theirs && !theirs.points ? `${match.with_name} farkled. Your throw.` : '',
    });
  };

  /* The way in, at the top of the ordinary screens. */
  const way = which =>
    `<button class="tv-open" data-key="table" data-act="tavern.open" data-v="${which}">Table view <em>trial</em></button>`;
  const offer = (view, which, stage) => {
    const before = GAME_VIEWS[view];
    GAME_VIEWS[view] = () => before().replace(stage, stage + way(which));
  };
  offer('farkle', 'farkle', '<div class="gstage fstage">');
  offer('h2h-farkle', 'h2h', '<div class="gstage fstage">');
  offer('blackjack', 'blackjack', '<div class="gstage table">');
  offer('h2h-blackjack', 'h2h-blackjack', '<div class="gstage table">');
  const liars = GAME_VIEWS['h2h-liars'];
  GAME_VIEWS['h2h-liars'] = () => {
    const html = liars();
    return html && way('h2h-liars') + html;
  };
  // the others are one screen high, so theirs goes in the line over the title
  const card = HOOKS.gameCard;
  HOOKS.gameCard = id =>
    ['coinFlip', 'multiplier', 'roulette'].includes(id)
      ? card(id).replace('<span class="mk">Instant</span>', way(id))
      : card(id);

  addActions('tavern', {
    face() {
      houseFace = houseFace === 'skull' ? 'prophet' : 'skull';
      try {
        localStorage.setItem(FACE, houseFace);
      } catch {}
      renderGames();
      redress();
    },
    dress() {
      wood = !wood;
      try {
        localStorage.setItem(SKIN, wood ? 'on' : 'off');
      } catch {}
      redress();
    },
    shade() {
      shade = isLight() ? 'dark' : 'light';
      try {
        localStorage.setItem(SHADE, shade);
      } catch {}
      document.querySelector('.gw.tavern')?.classList.toggle('light', isLight());
      Background.paint(performance.now());
      renderGames();
      redress();
    },
    open({ v }) {
      const [title, game] = TITLES[v],
        name = `tavern-${v}`;
      let stop = null,
        giveBack = () => {};
      const win = GameWindow.open({
        cls: isLight() ? 'tavern light' : 'tavern',
        title,
        game,
        label: `${title} at the table`,
        body: `<div class="tv" data-game="${name}" data-own></div>`,
        closed() {
          stop?.();
          giveBack();
        },
      });
      giveBack = borrowClouds(win.el);
      renderGames(name);
      if (v === 'multiplier') stop = flyCrow();
      if (v === 'coinFlip') stop = layCoin();
    },
  });
}
