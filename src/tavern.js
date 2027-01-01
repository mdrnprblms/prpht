/* Beta only, on trial: Farkle seen across a tavern table, with a cup, the dice where they land, and whoever you are
   playing sat opposite. It is another view of the same game: the models in games.js and server-matches.js still play
   it, and the taps are the same ones. Opened from a button on the ordinary Farkle screens. */
import { money, STAKE } from './rules.js';
import { addActions } from './hooks.js';
import { esc } from './helpers.js';
import { Bank, Farkle, GAME_VIEWS, H2H, dieSVG, renderGames } from './games.js';
import { avatar } from './page-foryou.js';
import { GameWindow } from './window.js';
import { Social } from './server-social.js';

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

const CUP = `<svg viewBox="0 0 100 112" aria-hidden="true"><ellipse cx="50" cy="104" rx="38" ry="7" fill="#000" opacity=".35"/><path d="M14 16h72l-9 80c-1 7-13 11-27 11s-26-4-27-11z" fill="#a6be47"/><path d="M14 16h20l5 89c-9-2-15-5-16-9z" fill="#bdd265"/><path d="M19 58c18 9 44 9 62 0l-2 14c-17 9-41 9-58 0z" fill="#3e5210"/><path d="M22 66c17 8 39 8 56 0" fill="none" stroke="#fcf4f6" stroke-width="1.6" stroke-dasharray="4 4"/><ellipse cx="50" cy="16" rx="36" ry="10" fill="#1c2606" stroke="#d6e0a8" stroke-width="4"/></svg>`;
const PATRON = `<svg viewBox="0 0 240 150" aria-hidden="true"><path d="M34 150c4-42 30-60 58-68l28 16 28-16c28 8 54 26 58 68z" fill="#56701a"/><path d="M92 82l28 40 28-40-28 16z" fill="#a6be47"/><path d="M76 62c0-34 18-56 44-56s44 22 44 56c0 14-6 26-12 32-8-6-20-10-32-10s-24 4-32 10c-6-6-12-18-12-32z" fill="#3e5210"/><ellipse cx="120" cy="56" rx="27" ry="31" fill="#12180a"/><ellipse cx="58" cy="146" rx="20" ry="11" fill="#b98b66"/><ellipse cx="182" cy="146" rx="20" ry="11" fill="#b98b66"/></svg>`;
const EYES = `<span class="tv-eyes"><i></i><i></i></span>`;

const die = (face, cls = '') => `<span class="tv-mini ${cls}">${dieSVG(face)}</span>`;
const count = n => n.toLocaleString('en-GB');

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
        `<button class="tv-die${gathering ? ' gather' : ''}" data-key="t${t.n}-${i}" style="${place(t.n, i)}" data-act="g" data-g="${g}" data-a="toggle" data-v="${i}" aria-pressed="${m.selection.has(i)}" aria-label="Die showing ${d.face}" ${!choosing || m.tumbling ? 'disabled' : ''}>${dieSVG(d.face)}</button>`,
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
  const button = (a, label, ok, cls = '') =>
    `<button class="tv-btn ${cls}" data-act="g" data-g="${g}" data-a="${a}" data-v="" ${ok ? '' : 'disabled'}>${label}</button>`;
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
  return `<div class="tv-opp" data-key="opp">${PATRON}<span class="tv-face">${who.face}</span>
      <span class="tv-name">${esc(who.name)}</span>${who.say ? `<span class="tv-bubble">${esc(who.say)}</span>` : ''}</div>
    <dl class="tv-score" data-key="score">${score.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="tv-table" data-key="table">
      <span class="tv-candle" data-key="candle" aria-hidden="true"><i></i></span>
      <div class="tv-theirs" data-key="theirs">${(who.throwDice || []).map(f => die(f)).join('')}</div>
      ${m.phase === 'farkled' ? '<p class="tv-call" data-key="call" role="alert">You farkled!</p>' : ''}
      <div class="tv-dice" data-key="dice">${dice}</div>
      <div class="tv-kept" data-key="kept" aria-label="Kept this turn">${t.kept.map(f => die(f)).join('')}</div>
      <span class="tv-cup${rolling ? ' shake' : ''}" data-key="cup">${CUP}</span>
    </div>
    <p class="tv-say" data-key="say" aria-live="polite">${esc(m.note || say || '')}</p>
    <div class="tv-controls" data-key="controls">${controls}</div>
    <p class="tv-rules" data-key="rules">1 = 100 · 5 = 50 · three of a kind = face × 100 (1s: 1,000), doubling for each extra · straight or three pairs 1500</p>`;
}

export function useTavern() {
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
    return table('solo', 'farkle', m, { name: 'The House', face: EYES, say, live: true });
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
      name: match.with_name,
      face: avatar(match.with_name, 50),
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
  const offer = (view, which) => {
    const before = GAME_VIEWS[view];
    GAME_VIEWS[view] = () =>
      before().replace(
        '<div class="gstage fstage">',
        `<div class="gstage fstage"><button class="tv-open" data-key="table" data-act="tavern.open" data-v="${which}">Table view <em>trial</em></button>`,
      );
  };
  offer('farkle', 'farkle');
  offer('h2h-farkle', 'h2h');
  addActions('tavern', {
    open({ v }) {
      GameWindow.open({
        cls: 'tavern',
        title: 'Farkle',
        game: 'farkle',
        label: 'Farkle at the table',
        body: `<div class="tv" data-game="tavern-${v}" data-own></div>`,
      });
      renderGames(`tavern-${v}`);
    },
  });
}
