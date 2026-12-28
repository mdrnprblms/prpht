/* prpht web demo: the iOS app's screens. Rules live in rules.js, mini-games in games.js. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const D = DATA;
/* Shown as the nearest price a bookmaker would quote. Returns are always worked out from the exact price. */
const PRICES = [
  '1/100',
  '1/50',
  '1/33',
  '1/25',
  '1/20',
  '1/16',
  '1/14',
  '1/12',
  '1/10',
  '1/9',
  '1/8',
  '1/7',
  '1/6',
  '1/5',
  '2/9',
  '1/4',
  '2/7',
  '3/10',
  '1/3',
  '4/11',
  '2/5',
  '4/9',
  '1/2',
  '8/15',
  '4/7',
  '8/13',
  '4/6',
  '8/11',
  '4/5',
  '5/6',
  '10/11',
  '1/1',
  '11/10',
  '6/5',
  '5/4',
  '11/8',
  '6/4',
  '13/8',
  '7/4',
  '15/8',
  '2/1',
  '9/4',
  '5/2',
  '11/4',
  '3/1',
  '10/3',
  '7/2',
  '4/1',
  '9/2',
  '5/1',
  '11/2',
  '6/1',
  '13/2',
  '7/1',
  '15/2',
  '8/1',
  '17/2',
  '9/1',
  '10/1',
  '11/1',
  '12/1',
  '14/1',
  '16/1',
  '18/1',
  '20/1',
  '22/1',
  '25/1',
  '28/1',
  '33/1',
  '40/1',
  '50/1',
  '66/1',
  '80/1',
  '100/1',
].map(s => {
  const [a, b] = s.split('/');
  return [s, a / b];
});
function frac(dec) {
  const p = dec - 1;
  if (!(p > 0)) return '1/1';
  if (p > 100) return `${Math.round(p)}/1`;
  return PRICES.reduce((best, x) => (Math.abs(Math.log(x[1] / p)) < Math.abs(Math.log(best[1] / p)) ? x : best))[0];
}
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));
const shuffle = a => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const isDark = () =>
  document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme:dark)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;
const PHOTOS = { dee: 'dee', marcus: 'marcus', priya: 'priya', simon: 'simon' };
const FRIEND_BETS = [...D.friendsFeed, ...EXTRA_FRIEND_BETS].sort((a, b) => agoMinutes(a.ago) - agoMinutes(b.ago));
const KICK = kickoffParser(D.fixtures.map(f => f.time));

/* ===== Icons (SF Symbol stand-ins) ===== */
const svg = (d, w = 2) => `<svg class="i s" viewBox="0 0 24 24" stroke-width="${w}">${d}</svg>`;
const I = {
  person: svg(
    '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3.2"/><path d="M5.8 18.6c1.6-2.5 3.9-3.6 6.2-3.6s4.6 1.1 6.2 3.6"/>',
  ),
  trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', 2.4),
  heart: svg('<path d="M12 20.3S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 10.9-8.5 10.9z"/>'),
  heartf:
    '<svg class="i" viewBox="0 0 24 24"><path d="M12 20.3S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.4c0 6-8.5 10.9-8.5 10.9z" fill="currentColor"/></svg>',
  plus: svg('<path d="M12 4.5v15M4.5 12h15"/>', 2.8),
  pluscirc: svg('<circle cx="12" cy="12" r="10"/><path d="M12 7.5v9M7.5 12h9"/>'),
  docsrch: svg(
    '<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M13 3l6 6v2M13 3v5a1 1 0 0 0 1 1h5"/><circle cx="16" cy="16.5" r="3"/><path d="M18.3 18.8L21 21.5"/>',
    1.6,
  ),
  xfill:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor" mask="url(#mx)"/></svg>',
  chkfill:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor" mask="url(#mc)"/></svg>',
  circle: svg('<circle cx="12" cy="12" r="10.2"/>', 1.8),
  check: svg('<path d="M4.5 12.5l5 5L19.5 7"/>', 2.6),
  copy: svg(
    '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  ),
  chevR: svg('<path d="M9 5l7 7-7 7"/>', 3),
  chevL: svg('<path d="M15 4.5L7.5 12l7.5 7.5"/>', 2.8),
  chevD: svg('<path d="M5 9l7 7 7-7"/>', 3),
  chevU: svg('<path d="M5 15l7-7 7 7"/>', 3),
  updown: svg('<path d="M7 9.5l5-5 5 5M7 14.5l5 5 5-5"/>', 2.4),
  trophy: svg(
    '<path d="M7 4h10v6a5 5 0 0 1-10 0V4zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 15v3M8.5 20h7"/>',
    1.8,
  ),
  target: svg(
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  ),
  phone: svg(
    '<path d="M6.6 3.5l2.2-.3 1.8 4.2-1.9 1.4a11 11 0 0 0 5.5 5.5l1.4-1.9 4.2 1.8-.3 2.2a2.5 2.5 0 0 1-2.5 2.1A15.5 15.5 0 0 1 4.5 6a2.5 2.5 0 0 1 2.1-2.5z"/>',
    1.8,
  ),
  seal: '<svg class="i" viewBox="0 0 24 24"><path d="M12 1.5l2.6 2 3.3-.3 1.1 3.1 2.8 1.8-.9 3.2.9 3.2-2.8 1.8-1.1 3.1-3.3-.3-2.6 2-2.6-2-3.3.3-1.1-3.1-2.8-1.8.9-3.2-.9-3.2 2.8-1.8L6.1 3.2l3.3.3z" fill="currentColor" mask="url(#mc)"/></svg>',
  tap: svg(
    '<path d="M9.5 12V5.5a1.6 1.6 0 0 1 3.2 0V11l4.2.9a2.2 2.2 0 0 1 1.7 2.3l-.4 3.3a3 3 0 0 1-3 2.6H11a3 3 0 0 1-2.5-1.3L5.6 14a1.2 1.2 0 0 1 1.7-1.6z"/>',
    1.8,
  ),
  share: svg(
    '<path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H6a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1"/>',
  ),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 2.8),
  dots: '<svg class="i" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/></svg>',
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 3.2),
  pound: svg(
    '<circle cx="12" cy="12" r="10"/><path d="M15 8.5c-.6-1-1.5-1.5-2.6-1.5-1.7 0-2.7 1.2-2.7 2.9 0 2 .5 3.2.3 4.8-.1.8-.5 1.6-1.2 2.3H15.5M8.3 12.300h5.200"/>',
    1.7,
  ),
  ticket: svg(
    '<path d="M5.5 3.500h13v17l-2.200-1.500-2.200 1.500-2.100-1.500-2.100 1.500-2.200-1.500-2.200 1.500zM9 8.500h6M9 12.500h6"/>',
    1.8,
  ),
  cal: svg(
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>',
    1.8,
  ),
  video: svg(
    '<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="M15.5 10.500l6-3v9l-6-3M9 9.500v5M6.500 12h5"/>',
    1.8,
  ),
};
const SYM = {
  'For You':
    '<path d="M10 3l2 5.5L17.500 10 12 12l-2 5.500L8 12l-5.500-2L8 8.500zM18 14l1 2.500 2.500 1-2.500 1L18 21l-1-2.500-2.500-1 2.500-1z"/>',
  Politics: '<path d="M3 9l9-5 9 5zM5 11v7M10 11v7M14 11v7M19 11v7M3 20.500h18"/>',
  Gaming:
    '<rect x="2.500" y="7" width="19" height="11" rx="5.500"/><path d="M7.500 10.500v4M5.500 12.500h4M16 11.500h.01M18 14h.01"/>',
  Energy: '<path d="M13 2L4.500 14H11l-1 8 8.500-12H12z"/>',
  Tech: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2.500V6M15 2.500V6M9 18v3.500M15 18v3.500M2.500 9H6M2.500 15H6M18 9h3.500M18 15h3.500"/>',
  Crypto:
    '<circle cx="12" cy="12" r="10"/><path d="M9.500 7.500h4a2.200 2.200 0 0 1 0 4.500h-4zm0 4.500h4.500a2.200 2.200 0 0 1 0 4.500H9.500zM11 5.500v2M11 16.500v2"/>',
  'Mini Games':
    '<rect x="3" y="8" width="12" height="12" rx="3"/><path d="M9 8l3-4.500 9 4-3.500 9-2.500-1M7 12h.01M11 16h.01"/>',
};
const SPORT_ASSET = {
  Football: 'football',
  Basketball: 'basketball',
  Cricket: 'cricket',
  Racing: 'racing',
  Tennis: 'tennis',
  'Love Island': 'love-island',
};
const MINI = 'Mini Games';
const sportIcon = s =>
  SPORT_ASSET[s]
    ? `<span class="sico" style="--src:url(../icon-${SPORT_ASSET[s]}.svg)"></span>`
    : SYM[s]
      ? svg(SYM[s])
      : D.marketSports.includes(s)
        ? I.trend
        : '';

/* ===== State (AppState.swift, plus the web demo's own social features) ===== */
const sweepObj = s => ({ ...s, entrants: s.entrants.map(w => ({ who: w })), pending: [] });
function seedSweeps() {
  const a = JSON.parse(JSON.stringify(D.sweeps)).map(sweepObj);
  const s3 = a.find(s => s.id === 's3');
  if (s3) {
    const pk = { Dee: 'Bayern Munich', Aoife: 'Draw', Tom: 'Dortmund' };
    s3.entrants.forEach(e => (e.pick = pk[e.who]));
    s3.winner = 'Aoife';
    s3.pot = 3;
  }
  return a;
}
const S = {
  page: 0,
  sport: 'For You',
  feed: [],
  feedVersion: 0,
  board: [],
  filter: '',
  open: new Set(),
  chart: {},
  bets: [],
  accaStake: null,
  simulating: false,
  settled: false,
  note: null,
  balance: 10,
  history: [],
  convos: JSON.parse(JSON.stringify(D.conversations)),
  sweeps: seedSweeps(),
  parties: {},
  liked: new Set(),
  me: 'Luke P',
  fault: '',
  expanded: null,
  newBet: null,
  sheet: null,
  thread: null,
  share: null,
  theme: 'system',
};
const newDraft = () => ({
  name: '',
  custom: false,
  question: '',
  responses: [],
  event: 0,
  invited: new Set(),
  phones: [],
  draftResp: '',
  draftPhone: '',
  phoneErr: '',
  video: null,
});
const L = D.ladder;
function driftOdds(o) {
  let n = 0;
  for (let i = 1; i < L.length; i++) if (Math.abs(L[i] - o) < Math.abs(L[n] - o)) n = i;
  return L[Math.min(L.length - 1, Math.max(0, n + rnd(-2, 3)))];
}
const winChance = o => (o > 1 ? Math.min(0.92, Math.max(0.03, Math.pow(1 / o, 0.88))) : 0.92);

const liven = (f, extra = {}) => ({
  ...f,
  sels: f.sels.map(s => ({ ...s, odds: driftOdds(s.odds) })),
  target: rnd(0, f.sels.length),
  likes: rnd(12, 162),
  ...extra,
});
function rebuildFeed() {
  const out = [];
  for (const sport of D.sportsList) out.push(...shuffle(D.fixtures.filter(x => x.sport === sport)).map(f => liven(f)));
  const fyCount = D.fixtures.filter(f => f.sport === 'For You').length;
  out.splice(
    fyCount,
    0,
    ...shuffle(D.fixtures.filter(f => f.id.startsWith('pm')))
      .slice(0, 3)
      .map(f => liven(f, { sport: 'For You' })),
  );
  S.feed = out;
  S.feedVersion++;
  S.board = sportsbookGroups(out, D);
}
const fixture = id => S.feed.find(f => f.id === id) || D.fixtures.find(f => f.id === id);
const isPlaced = (fx, name) => S.bets.some(b => b.id === `${fx}:${name}`);
const hasAcca = () => S.bets.length > 1;
const accaOdds = () => S.bets.reduce((a, b) => a * b.odds, 1);
/* One selection is a single, £1 unless changed. With two or more the accumulator takes the £1,
   and each single is only placed if it is given a stake. */
const single = b => (hasAcca() ? (b.stake ?? 0) : b.stake || 1);
const accaStake = () => (hasAcca() ? (S.accaStake ?? 1) : 0);
const pounds2 = n => Math.round(n * 100) / 100; // sums of 5p steps, without floating point dust
const totalStake = () => pounds2(S.bets.reduce((a, b) => a + single(b), 0) + accaStake());
const totalReturns = () => S.bets.reduce((a, b) => a + b.odds * single(b), 0) + accaOdds() * accaStake();
const slipBarVisible = () => S.page === 1 && (S.bets.length > 0 || S.settled);
const nowLabel = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
};
const convo = id => S.convos.find(c => c.id === id);
const sys = text => ({ system: true, text, t: 'now' });
const inSweep = s => s.entrants.some(e => e.who === 'You');
const sweepPot = s => (s.status === 'drawn' && typeof s.pot === 'number' ? s.pot : s.entrants.length);

let toastT;
function toast(msg, ms = Math.max(2600, msg.length * 65), undo = null) {
  const el = $('#toast'),
    box = $('div', el);
  box.textContent = msg;
  el.classList.add('on');
  const done = () => {
    el.classList.remove('on');
    $('button', box)?.remove();
  };
  if (undo) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Undo';
    b.addEventListener('click', e => {
      e.stopPropagation();
      clearTimeout(toastT);
      done();
      undo();
    });
    box.append(b);
  }
  clearTimeout(toastT);
  toastT = setTimeout(done, ms);
}
/* Takes picks off the slip and offers them back, with their stakes, for a few seconds. */
function offSlip(msg, change) {
  const bets = S.bets,
    acca = S.accaStake,
    keep = !S.settled;
  change();
  if (keep && bets.length)
    toast(msg, 6000, () => {
      if (S.simulating || S.settled) return;
      const added = S.bets.filter(b => !bets.some(x => x.matchId === b.matchId));
      S.bets = [...bets, ...added];
      S.accaStake ??= acca;
      renderAll();
    });
}
/* Something went wrong. In a sheet it stays by the buttons until the next try; elsewhere it shows for longer. */
function fault(msg) {
  if (!S.sheet || $('#sheets').dataset.closing) return toast(msg, Math.max(5000, msg.length * 90));
  S.fault = msg;
  renderSheet();
}
const faultHTML = () => (S.fault ? `<p class="fault" role="alert" data-key="fault">${esc(S.fault)}</p>` : '');

/* ===== Questions, in place of the browser's own pop-ups =====
   ask() gives true or false. With `input` it gives the words typed, and with `options` the one picked. */
let asking = null;
function ask({
  title,
  text = '',
  action = 'OK',
  cancel = 'Cancel',
  destructive = false,
  input = null,
  options = null,
}) {
  asking?.done(false);
  const layer = document.createElement('div'),
    back = document.activeElement;
  layer.className = 'ask';
  layer.innerHTML = `<button class="askscrim" data-ask="no" tabindex="-1" aria-label="${esc(cancel)}"></button>
    <form class="askcard" role="alertdialog" aria-modal="true" aria-labelledby="ask-t" ${text ? 'aria-describedby="ask-d"' : ''}>
      <h2 id="ask-t">${esc(title)}</h2>${text ? `<p id="ask-d">${esc(text)}</p>` : ''}
      ${input ? `<textarea name="words" rows="${input.rows || 3}" maxlength="${input.max || 500}" aria-label="${esc(input.label)}" placeholder="${esc(input.placeholder || '')}" ${input.readonly ? 'readonly' : ''}>${esc(input.value || '')}</textarea>` : ''}
      ${
        options
          ? options
              .map(
                (o, i) =>
                  `<button type="button" class="askbtn ${o.destructive ? 'destr' : ''}" data-ask="${i}">${esc(o.label)}</button>`,
              )
              .join('')
          : `<button type="submit" class="askbtn main ${destructive ? 'destr' : ''}">${esc(action)}</button>`
      }
      <button type="button" class="askbtn" data-ask="no">${esc(cancel)}</button></form>`;
  $('.device').appendChild(layer);
  const words = $('textarea', layer);
  return new Promise(ok => {
    const done = v => {
      if (asking?.layer !== layer) return;
      asking = null;
      layer.remove();
      if (back?.isConnected) back.focus({ preventScroll: true });
      ok(v);
    };
    asking = { layer, done };
    $('form', layer).addEventListener('submit', e => {
      e.preventDefault();
      if (options) return;
      if (words && !input.readonly && !words.value.trim()) return words.focus();
      done(words ? words.value.trim() : true);
    });
    layer.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-ask]');
      if (b) done(b.dataset.ask === 'no' ? false : options[+b.dataset.ask].value);
    });
    if (words && input.readonly) words.select();
    else (words || $('.askcard [data-ask="no"]', layer)).focus({ preventScroll: true });
  });
}
addEventListener(
  'keydown',
  e => {
    if (!asking) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      asking.done(false);
    }
  },
  true,
);

/* ===== Slide to confirm: the same step for every bet ===== */
const SLIDES = {}; // name -> what to do once slid across
const slideHTML = (
  name,
  label,
) => `<div class="confirm-slide" data-slide="${name}" data-key="slide-${name}"><span>${label}</span>
  <button type="button" class="knob" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">›</button></div>`;
(() => {
  let held = null; // { knob, from, at }
  const move = (knob, v) => {
    const at = Math.max(0, Math.min(1, v));
    knob.style.transform = `translateX(${at * (knob.parentElement.clientWidth - knob.offsetWidth - 8)}px)`;
    knob.setAttribute('aria-valuenow', Math.round(at * 100));
    return at;
  };
  const finish = async knob => {
    move(knob, 1);
    knob.disabled = true;
    try {
      await SLIDES[knob.parentElement.dataset.slide]();
    } finally {
      if (knob.isConnected) {
        knob.disabled = false;
        move(knob, 0);
      }
    }
  };
  document.addEventListener('pointerdown', e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled) return;
    held = { knob, from: e.clientX, at: 0 };
    knob.setPointerCapture(e.pointerId);
    knob.classList.add('held');
  });
  document.addEventListener('pointermove', e => {
    if (held)
      held.at = move(
        held.knob,
        (e.clientX - held.from) / scaleNow / (held.knob.parentElement.clientWidth - held.knob.offsetWidth - 8),
      );
  });
  const end = go => () => {
    if (!held) return;
    const { knob, at } = held;
    held = null;
    knob.classList.remove('held');
    if (go && at >= 0.95) finish(knob);
    else move(knob, 0);
  };
  document.addEventListener('pointerup', end(true));
  document.addEventListener('pointercancel', end(false));
  document.addEventListener('keydown', e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled) return;
    const at = +knob.getAttribute('aria-valuenow') / 100;
    if (e.key === 'ArrowRight' || e.key === 'End') {
      e.preventDefault();
      if (move(knob, e.key === 'End' ? 1 : at + 0.25) >= 0.95) finish(knob);
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      move(knob, at - 0.25);
    }
  });
  // a screen reader activates rather than drags
  document.addEventListener('click', async e => {
    const knob = e.target.closest?.('.knob');
    if (!knob || knob.disabled || e.detail !== 0) return;
    if (await ask({ title: 'Place this bet?', action: 'Place bet' })) finish(knob);
  });
})();

/* ===== Message options: the button beside a message, or a long press on it ===== */
const REPORT = {
  title: 'Report this',
  text: 'What is wrong? An admin will read this.',
  action: 'Send report',
  input: { label: 'What is wrong' },
};
/* Gives 'act' when the last option is picked: deleting your own message, or reporting someone else's. */
async function messageMenu(text, mine) {
  const pick = await ask({
    title: 'Message',
    options: [
      { label: 'Copy', value: 'copy' },
      mine
        ? { label: 'Delete', value: 'act', destructive: true }
        : { label: 'Report', value: 'act', destructive: true },
    ],
  });
  if (pick === 'copy')
    navigator.clipboard.writeText(text).then(
      () => toast('Message copied'),
      () => fault('Could not copy'),
    );
  return pick === 'act';
}
(() => {
  let timer = 0,
    x = 0,
    y = 0;
  const options = bubble => bubble.closest('.tcol')?.querySelector('.dots')?.click();
  const stop = () => clearTimeout(timer);
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('[data-hold]');
    stop();
    if (!b || e.pointerType === 'mouse') return;
    x = e.clientX;
    y = e.clientY;
    timer = setTimeout(() => options(b), 500);
  });
  document.addEventListener('pointermove', e => {
    if (Math.hypot(e.clientX - x, e.clientY - y) > 8) stop();
  });
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  document.addEventListener('contextmenu', e => {
    const b = e.target.closest?.('[data-hold]');
    if (b) {
      e.preventDefault();
      stop();
      if (!asking) options(b);
    }
  });
})();

/* ===== Only the front layer can be used ===== */
function useLayers() {
  const device = $('.device'),
    order = ['#pager,#slipbar-wrap,#bar', '#thread-host', '#overlays', '#sheets', '.qb', '.story', '.ask'];
  let last = null,
    covered = false;
  const settle = () => {
    const groups = order.map(s => $$(s, device));
    let top = 0;
    groups.forEach((g, i) => {
      if (i && g.some(el => !el.hidden && el.childElementCount)) top = i;
    });
    groups.forEach((g, i) =>
      g.forEach(el => {
        if (el.inert !== i < top) el.inert = i < top;
      }),
    );
    if (covered && !top && document.activeElement === document.body && last?.isConnected)
      last.focus({ preventScroll: true });
    covered = top > 0;
  };
  $('#pager').addEventListener('focusin', e => (last = e.target));
  $('#bar').addEventListener('focusin', e => (last = e.target));
  const watch = new MutationObserver(settle);
  const follow = () =>
    $$('#thread-host,#overlays,#sheets,.qb,.story', device).forEach(el =>
      watch.observe(el, { childList: true, attributes: true, attributeFilter: ['hidden'] }),
    );
  watch.observe(device, { childList: true });
  new MutationObserver(follow).observe(device, { childList: true });
  follow();
  settle();
}
function placeBet(fx, sel) {
  if (S.simulating) return toast('Simulation in progress');
  if (S.settled) startNewSlip();
  const id = `${fx}:${sel.name}`;
  if (S.bets.some(b => b.id === id)) {
    S.bets = S.bets.filter(b => b.id !== id);
    return renderAll();
  }
  S.bets = S.bets.filter(b => b.matchId !== fx);
  S.bets.push({
    id,
    matchId: fx,
    selection: sel.name,
    match: fixture(fx)?.match || '',
    odds: sel.odds,
    stake: null,
    outcome: null,
  });
  renderAll();
}
function startNewSlip() {
  if (S.simulating) return;
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
}
function clearSlip() {
  if (S.simulating) return;
  startNewSlip();
  if (S.sheet?.type === 'slip') closeSheet();
  renderAll();
}
function removeBet(id) {
  if (S.simulating) return;
  if (S.settled) startNewSlip();
  else S.bets = S.bets.filter(b => b.id !== id);
  renderAll();
}
const wait = ms => new Promise(r => setTimeout(r, ms));

async function runSimulation() {
  if (S.simulating) return;
  if (S.settled) return clearSlip();
  if (!S.bets.length) return toast('Add a bet first');
  const legs = S.bets.map(b => ({ ...b, stake: single(b) })),
    acca = accaStake(),
    stake = totalStake(),
    accaAt = accaOdds();
  if (!stake) return toast('Choose a stake first');
  if (stake > S.balance + 1e-9) return toast(`Not enough balance for ${money(stake)}`);
  S.simulating = true;
  S.note = null;
  S.bets.forEach(b => (b.outcome = null));
  S.balance -= stake;
  let returned = 0;
  const outcomes = [];
  renderAll();
  for (const leg of legs) {
    await wait(1100);
    const won = Math.random() < winChance(leg.odds),
      ret = won ? leg.odds * leg.stake : 0;
    outcomes.push(won);
    returned += ret;
    if (won) S.balance += ret;
    const b = S.bets.find(x => x.id === leg.id);
    if (b) b.outcome = won ? { won: true, ret } : { won: false };
    if (leg.stake)
      S.history.unshift({
        label: leg.selection,
        match: leg.match,
        odds: leg.odds,
        stake: leg.stake,
        won,
        returns: ret,
        type: 'Single',
      });
    renderAll();
  }
  if (acca) {
    await wait(1100);
    const w = outcomes.every(Boolean),
      ret = w ? accaAt * acca : 0;
    returned += ret;
    if (w) S.balance += ret;
    S.history.unshift({
      label: `${legs.length}-fold Accumulator`,
      match: legs.map(l => l.selection).join(' / '),
      odds: accaAt,
      stake: acca,
      won: w,
      returns: ret,
      type: 'Acca',
    });
  }
  const net = returned - stake;
  S.simulating = false;
  S.settled = true;
  S.note = { net, returned };
  toast(net >= 0 ? `Up ${money(net)}!` : `Down ${money(Math.abs(net))}`);
  renderAll();
}
const pl = () => S.history.reduce((a, h) => a + (h.returns - h.stake), 0);
function resetDemo() {
  S.balance = 10;
  S.history = [];
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
  S.parties = {};
  S.liked = new Set();
  S.expanded = null;
  S.sweeps = seedSweeps();
  S.convos = JSON.parse(JSON.stringify(D.conversations));
  H2H.matches = [];
  rebuildFeed();
  renderAll();
}
function lastLine(c) {
  const m = c.msgs[c.msgs.length - 1];
  return !m ? '' : m.kindBet ? I.target + esc(m.line) : esc(m.text);
}

/* ---- Group bets: flat £1 entry, whole pot to one winner, no fees ---- */
function joinSweep(id, pick) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s || s.status === 'drawn') return;
  if (inSweep(s)) return toast('You are already in');
  if (S.balance < 1) return toast('Not enough balance');
  S.balance -= 1;
  s.entrants.push({ who: 'You', pick });
  toast(pick ? `You're in · ${pick}` : `Joined · pot now ${money(sweepPot(s))}`);
}
function drawSweep(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s || s.status === 'drawn') return;
  if (s.entrants.length < 2) return toast('Need at least two entrants');
  const taken = new Set(s.entrants.filter(e => e.pick).map(e => e.pick));
  let pool = shuffle(s.runners.filter(r => !taken.has(r)));
  if (!pool.length) pool = shuffle(s.runners);
  s.entrants.forEach(e => {
    if (!e.pick) e.pick = pool.shift() || s.runners[rnd(0, s.runners.length)];
  });
  const pot = sweepPot(s),
    w = s.entrants[rnd(0, s.entrants.length)];
  s.winner = w.who;
  s.pot = pot;
  s.status = 'drawn';
  if (w.who === 'You') {
    S.balance += pot;
    toast(`You won ${money(pot)}!`);
  } else toast(`${w.who} won ${money(pot)}`);
}
function sweepChat(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s) return null;
  const cid = 'sw-' + id;
  if (!convo(cid))
    S.convos.unshift({
      id: cid,
      who: s.name,
      color: '#A6BE47',
      group: true,
      members: ['You', ...s.entrants.map(e => e.who).filter(w => w !== 'You')],
      msgs: [
        sys(`${s.event} · £1 each · no fees`),
        { who: s.host, text: `pot is ${money(sweepPot(s))} and climbing`, t: 'now' },
      ],
    });
  return cid;
}
function normalisePhone(raw) {
  const digits = String(raw)
    .replace(/[^\d+]/g, '')
    .replace(/(?!^)\+/g, '');
  let bare = digits.replace(/^\+/, '');
  if (bare.length < 10 || bare.length > 13) return null;
  if (bare[0] === '0') bare = '44' + bare.slice(1);
  return bare;
}
function createGroupBet() {
  const n = S.newBet,
    ev = D.sweepEvents[n.event];
  if (S.balance < 1) {
    toast('Not enough balance');
    return false;
  }
  let runners, event;
  if (n.custom) {
    const q = n.question.replace(/\s+/g, ' ').trim();
    if (!q) {
      toast('Write your custom question first');
      return false;
    }
    if (n.responses.length < 2) {
      toast('Add at least two answers');
      return false;
    }
    event = q;
    runners = n.responses.slice();
  } else {
    event = ev.event;
    runners = ev.runners.slice();
  }
  S.balance -= 1;
  const name = n.name.trim() || 'Untitled group bet';
  const sw = {
    id: 'sx' + Date.now(),
    name,
    host: 'You',
    event,
    runners,
    custom: n.custom,
    video: n.video?.url,
    entrants: [{ who: 'You' }, ...[...n.invited].map(w => ({ who: w }))],
    pending: n.phones.map(p => p.display),
    status: 'open',
  };
  S.sweeps.unshift(sw);
  S.convos.unshift({
    id: 'sw-' + sw.id,
    who: name,
    color: '#A6BE47',
    group: true,
    members: ['You', ...n.invited],
    msgs: [
      sys(
        event +
          ' · £1 each · no fees' +
          (n.custom ? ' · settle by group agreement' : '') +
          (n.phones.length ? ` · ${n.phones.length} invited by text` : ''),
      ),
    ],
  });
  const count = n.invited.size + n.phones.length;
  S.newBet = null;
  toast(`Group bet created · ${count} invited` + (sw.video ? ' · clip attached' : ''));
  return true;
}

/* ---- Fixtures run-in map + watch parties ---- */
const VENUES = ['The Crown & Anchor', 'Mine – big telly', 'The Dog House', 'Priya’s place', 'The Railway Tavern'];
function clusters() {
  const by = {};
  FRIEND_BETS.forEach((f, i) => (by[f.matchId] = by[f.matchId] || []).push({ ...f, idx: i }));
  const out = [],
    seen = new Set();
  const push = id => {
    if (seen.has(id)) return;
    seen.add(id);
    const info = D.fixtures.find(f => f.id === id),
      bets = by[id] || [];
    if (!info) return;
    const match = bets[0]?.match || info.match;
    if (!out.some(r => r.match === match && r.info.time === info.time)) out.push({ id, info, match, bets });
  };
  FRIEND_BETS.forEach(b => push(b.matchId));
  D.fixtures.filter(f => f.sport !== 'For You' && !D.marketSports.includes(f.sport)).forEach(f => push(f.id));
  return out.sort((a, b) => KICK.sortKey(a.info.time) - KICK.sortKey(b.info.time));
}
function partyChat(id) {
  const p = S.parties[id],
    cid = 'wp-' + id;
  if (!p) return null;
  if (!convo(cid))
    S.convos.unshift({
      id: cid,
      who: p.match,
      color: '#A6BE47',
      group: true,
      members: ['You', ...p.invited],
      msgs: [sys(`Watch party at ${p.where} · ${p.when}`), { who: p.invited[0] || 'Simon', text: 'in', t: 'now' }],
    });
  return cid;
}
function organiseParty(id) {
  const row = clusters().find(r => r.id === id);
  if (!row) return;
  const people = [...new Set(row.bets.map(b => b.who))];
  S.parties[id] = {
    where: VENUES[rnd(0, VENUES.length)],
    when: KICK.label(row.info.time),
    going: ['You'],
    match: row.match,
    invited: people,
  };
  partyChat(id);
  toast(`Watch party created · ${people.length} invited`);
}
function toggleGoing(id) {
  const p = S.parties[id];
  if (!p) return;
  const i = p.going.indexOf('You');
  if (i < 0) {
    p.going.push('You');
    toast("You're going");
  } else {
    p.going.splice(i, 1);
    toast('Left the watch party');
  }
}
function addToCalendar(id) {
  const row = clusters().find(r => r.id === id);
  if (!row) return;
  const start = KICK.date(row.info.time) || new Date(Date.now() + 36e5),
    end = new Date(+start + 72e5);
  const at = d =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
  const title = (row.match + (S.parties[id] ? ' — watch party' : '')).replace(/([,;\\])/g, '\\$1');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//prpht//demo//EN',
    'BEGIN:VEVENT',
    `UID:${id}-${+start}@prpht.net`,
    `DTSTAMP:${at(new Date())}`,
    `DTSTART:${at(start)}`,
    `DTEND:${at(end)}`,
    `SUMMARY:${title}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `prpht-${id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Calendar file downloaded');
}
function setTheme(v) {
  S.theme = v;
  if (v === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = v;
  try {
    localStorage.setItem('prpht-theme', v);
  } catch {}
}

/* ===== DOM patching: keeps elements (and so scroll, focus and transitions) across renders ===== */
const sameNode = (a, b) =>
  a.nodeType === b.nodeType &&
  a.nodeName === b.nodeName &&
  (a.nodeType !== 1 || a.getAttribute('data-key') === b.getAttribute('data-key'));
function patchChildren(a, b) {
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    let match = null;
    if (cur && sameNode(cur, n)) match = cur;
    else if (n.nodeType === 1 && n.hasAttribute('data-key'))
      for (let c = cur; c; c = c.nextSibling)
        if (sameNode(c, n)) {
          match = c;
          break;
        }
    if (!match) {
      a.insertBefore(n, cur);
      continue;
    }
    if (match === cur) cur = cur.nextSibling;
    else a.insertBefore(match, cur);
    patchNode(match, n);
  }
  while (cur) {
    const next = cur.nextSibling;
    cur.remove();
    cur = next;
  }
}
function patchNode(a, b) {
  if (a.nodeType !== 1) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes])
    if (!b.hasAttribute(name) && !(a.tagName === 'CANVAS' && (name === 'width' || name === 'height')))
      a.removeAttribute(name);
  if (a.hasAttribute('data-own')) return;
  patchChildren(a, b);
  if (a.tagName === 'INPUT' && a !== document.activeElement && a.type !== 'file')
    a.value = b.getAttribute('value') || '';
  if (a.tagName === 'SELECT') a.value = b.querySelector('option[selected]')?.value ?? a.options[0]?.value;
}
function morph(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  patchChildren(el, t.content);
}

/* ===== One-card-per-swipe vertical pager (VerticalPager) ===== */
class Pager {
  constructor(host, { wraps = false, onIndex = () => {} } = {}) {
    Object.assign(this, {
      host,
      wraps,
      onIndex,
      index: 0,
      count: 0,
      slots: [],
      key: null,
      touched: Date.now(),
      moved: false,
    });
    let start = null,
      wheelT = 0,
      wheelLock = false;
    host.tabIndex = 0;
    host.addEventListener('pointerdown', e => {
      this.touched = Date.now();
      this.moved = false;
      cancelAnimationFrame(this.gliding);
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, on: false, base: 0 };
      // a card still on its way is caught where it is, and that touch never presses what is on it
      const el = this.slots[this.at(this.index)],
        at = el ? new DOMMatrix(getComputedStyle(el).transform).m42 : 0;
      if (Math.abs(at) > 8) {
        start.base = start.dy = at;
        this.moved = true;
        host.classList.add('dragging');
        this.layout(at);
      }
    });
    host.addEventListener('pointermove', e => {
      if (!start || !(e.buttons & 1)) return;
      const dx = (e.clientX - start.x) / scaleNow,
        dy = (e.clientY - start.y) / scaleNow;
      if (!start.on) {
        if (Math.abs(dy) < 6 || Math.abs(dy) <= Math.abs(dx)) return;
        start.on = true;
        this.moved = true;
        host.setPointerCapture(e.pointerId);
        // one drag either scrolls a tall card or turns to the next, never both
        if (!start.base && this.room(-Math.sign(dy)) > 1)
          Object.assign(start, { from: this.card().scrollTop, dy, at: performance.now(), speed: 0 });
        else host.classList.add('dragging');
      }
      if (start.from !== undefined) {
        const now = performance.now();
        if (now > start.at) {
          start.speed = (dy - start.dy) / (now - start.at);
          start.at = now;
        }
        start.dy = dy;
        this.card().scrollTop = start.from - dy;
        return;
      }
      const atEnd = !this.wrapping && ((this.index === 0 && dy > 0) || (this.index >= this.count - 1 && dy < 0));
      start.dy = start.base + (atEnd ? dy / 3 : dy);
      this.layout(start.dy);
    });
    const end = () => {
      if (!start) return;
      const { dy, on, t, from, at, base, speed: pace } = start;
      start = null;
      if (!on) {
        if (base) {
          host.classList.remove('dragging');
          this.layout(0);
        }
        return;
      }
      if (from !== undefined) {
        if (!reduceMotion && performance.now() - at < 60) this.glide(pace);
        return;
      }
      host.classList.remove('dragging');
      const h = host.clientHeight,
        speed = (dy - base) / Math.max(1, performance.now() - t);
      const step = speed < -0.5 ? 1 : speed > 0.5 ? -1 : dy < -h * 0.18 ? 1 : dy > h * 0.18 ? -1 : 0;
      this.go(this.index + step);
    };
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener(
      'click',
      e => {
        if (this.moved) {
          e.stopPropagation();
          e.preventDefault();
          this.moved = false;
        }
      },
      true,
    );
    host.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        this.touched = Date.now();
        clearTimeout(wheelT);
        wheelT = setTimeout(() => (wheelLock = false), 180);
        if (!wheelLock && this.room(Math.sign(e.deltaY)) > 1) {
          this.card().scrollTop += e.deltaY;
          wheelLock = this.room(Math.sign(e.deltaY)) <= 1;
          return;
        }
        if (wheelLock || Math.abs(e.deltaY) < 8) return;
        wheelLock = true;
        this.go(this.index + Math.sign(e.deltaY));
      },
      { passive: false },
    );
    host.addEventListener('keydown', e => {
      const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        this.touched = Date.now();
        if (this.room(step) > 1) this.card().scrollTop += step * host.clientHeight * 0.6;
        else this.go(this.index + step);
      }
    });
  }
  get wrapping() {
    return this.wraps && this.count >= 3;
  }
  at(i) {
    return !this.count
      ? 0
      : this.wrapping
        ? ((i % this.count) + this.count) % this.count
        : Math.min(Math.max(i, 0), this.count - 1);
  }
  /* Rebuild only when the list itself changes; otherwise patch each card in place. */
  set(key, items) {
    if (key !== this.key) {
      this.key = key;
      this.index = 0;
      this.host.textContent = '';
      this.slots = items.map(() => {
        const d = document.createElement('div');
        d.className = 'slot';
        this.host.append(d);
        return d;
      });
    }
    this.count = items.length;
    items.forEach((html, i) => morph(this.slots[i], html));
    this.layout(0);
    this.fit();
    if (this.announced !== key) {
      this.announced = key;
      this.onIndex(this.at(this.index));
    }
  }
  go(i) {
    cancelAnimationFrame(this.gliding);
    const was = this.at(this.index);
    this.index = this.wrapping ? i : this.at(i);
    if (this.at(this.index) !== was && this.card()) this.card().scrollTop = 0;
    this.layout(0);
    this.onIndex(this.at(this.index));
  }
  layout(drag) {
    const h = this.host.clientHeight,
      n = this.count,
      cur = this.at(this.index);
    this.slots.forEach((el, i) => {
      let d = i - cur;
      if (this.wrapping) {
        d = ((d % n) + n) % n;
        if (d > n / 2) d -= n;
      }
      const near = Math.abs(d) <= 1,
        was = el._d;
      /* A card jumping round the seam must not slide across the screen. */
      el.classList.toggle('jump', was === undefined || Math.abs(d - was) > 1);
      el._d = d;
      el.style.transform = `translateY(${d * h + drag}px)`;
      el.style.visibility = near ? '' : 'hidden';
      el.inert = d !== 0;
    });
  }
  /* A card too tall for the screen closes its gaps first, then scrolls. */
  fit() {
    if (!this.host.clientHeight) return;
    for (const el of this.slots) {
      const card = el.firstElementChild;
      if (!card) continue;
      const at = card.scrollTop;
      el.classList.remove('tight');
      if (card.scrollHeight > card.clientHeight + 1) el.classList.add('tight');
      card.scrollTop = at;
    }
  }
  card() {
    return this.slots[this.at(this.index)]?.firstElementChild;
  }
  /* How far the card on screen can still scroll. dir: 1 towards its end, -1 towards its start. */
  room(dir) {
    const c = this.card();
    return !c ? 0 : dir > 0 ? c.scrollHeight - c.clientHeight - c.scrollTop : c.scrollTop;
  }
  glide(speed) {
    const c = this.card();
    let last = performance.now();
    const step = now => {
      const dt = Math.min(32, now - last);
      last = now;
      c.scrollTop -= speed * dt;
      speed *= Math.pow(0.996, dt);
      this.gliding = Math.abs(speed) > 0.03 ? requestAnimationFrame(step) : 0;
    };
    this.gliding = requestAnimationFrame(step);
  }
}

/* ===== Shared view helpers ===== */
const FRAMES = new Set(); // lower-cased names wearing the founding tester frame
const avatar = (who, size) => {
  const k = who.toLowerCase(),
    p = PHOTOS[k],
    framed = FRAMES.has(k);
  const inner = framed ? size - 2 * Math.max(2, Math.round(size / 18)) : size;
  const face = p
    ? `<img class="av" src="${p.includes(':') ? esc(p) : `../dp-${p}.jpg`}" width="${inner}" height="${inner}" alt="">`
    : initial(k === 'you' ? S.me : who, inner);
  if (!framed) return face;
  return `<span class="framed" style="width:${size}px;height:${size}px" title="Founding tester">${face}${size >= 54 ? '<i aria-hidden="true">£</i>' : ''}</span>`;
};
const initial = (name, size) =>
  `<span class="av ini" style="width:${size}px;height:${size}px;font-size:${Math.max(11, size * 0.42)}px" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`;
const disc = (letter, color, size) =>
  `<span class="av" style="width:${size}px;height:${size}px;background:${color};font-size:${size * 0.42}px" aria-hidden="true">${esc(letter)}</span>`;
const balance = () =>
  `<div class="bal" aria-label="Balance"><small>BALANCE</small><span class="js-bal">${money(S.balance)}</span></div>`;
const acctBtn = () =>
  `<button class="acct" data-act="account" aria-label="Account">${window.PICTURE_BUTTON ? avatar('You', 30) : I.person}</button>`;
const dropdown = (
  name,
  value,
  label,
  icon,
  options,
) => `<label class="dd"><span class="dd-pill">${icon}<b>${esc(label)}</b>${I.chevD}</span>
  <select data-sel="${name}" aria-label="${name === 'sport' ? 'Category' : 'Sport filter'}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const stack = (names, size) => `<span class="stackav">${names.map(n => avatar(n, size)).join('')}</span>`;
const convoAvatar = (c, size = 44) => {
  if (!c.group) return avatar(c.who, size); // their picture or their initial, framed if they have the frame
  const faces = (c.members || []).filter(m => m !== 'You').slice(0, 2);
  return faces.length ? stack(faces, Math.round(size * 0.77)) : disc(c.who[0], c.color, size);
};

/* ===== For You ===== */
const PLACEMENTS = [
  ['coinFlip', 2],
  ['roulette', 4],
  ['multiplier', 5],
  ['farkle', 7],
  ['blackjack', 8],
];
function feedSlots() {
  if (S.sport === MINI) return Object.keys(GAMES).map(game => ({ game }));
  const out = S.feed.filter(f => f.sport === S.sport).map(fx => ({ fx }));
  if (S.sport === 'For You' && out.length)
    PLACEMENTS.forEach(([game, at], dealt) => out.splice(Math.min(at + dealt, out.length), 0, { game }));
  return out;
}
const PMC = ['#A6BE47', '#55828B', '#7D84B2', '#8FA6CB', '#D946EF'];
function pmSeed(str) {
  let h = 2166136261;
  for (const b of new TextEncoder().encode(str)) {
    h ^= b;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}
const pmCache = {};
function pmHistory(id) {
  if (pmCache[id]) return pmCache[id];
  const fx = D.fixtures.find(f => f.id === id) || D.fixtures[0];
  let s = (pmSeed(id) | 1) >>> 0;
  const next = () => {
    s = (s ^ (s << 13)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ (s << 5)) >>> 0;
    return s / 4294967295;
  };
  const N = 90,
    shocks = Array.from({ length: N }, () => (next() - 0.5) * 2);
  const series = fx.sels.map((sel, si) => {
    const pEnd = Math.min(0.97, Math.max(0.03, 1 / sel.odds)),
      pStart = Math.min(0.97, Math.max(0.03, pEnd + (next() - 0.5) * 0.36));
    let drift = 0;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      drift = drift * 0.86 + shocks[i] * 0.014;
      pts.push(
        Math.min(0.97, Math.max(0.02, pStart + (pEnd - pStart) * t + Math.sin(t * 9.7 + si * 2.1) * 0.012 + drift)),
      );
    }
    pts[N - 1] = pEnd;
    return pts;
  });
  return (pmCache[id] = { fx, series });
}
const returnFigure = n => (Math.round(n * 100) % 100 === 0 ? `£${Math.round(n)}` : money(n));
function sheetOdds() {
  const h = pmHistory(S.oddsFx),
    pos = S.chart[S.oddsFx] ?? 89;
  const legend = h.fx.sels
    .map(
      (s, i) =>
        `<div class="lg"><i style="background:${PMC[i % PMC.length]}"></i><span>${esc(s.name)}</span><b>${Math.floor(h.series[i][pos] * 100)}%</b></div>`,
    )
    .join('');
  return `<div class="pmh ohsheet"><h3>${esc(h.fx.match)}</h3><p>${esc(KICK.label(h.fx.time))} · ${esc(h.fx.league)}</p>
    <canvas class="chart" data-own data-fx="${S.oddsFx}" role="img" aria-label="Price history for ${esc(h.fx.match)}. Drag to scrub."></canvas>${legend}</div>`;
}
function fixtureCard(fx) {
  const market = D.marketSports.includes(fx.sport),
    liked = S.liked.has(fx.id);
  const sel = fx.sels[Math.min(fx.target, fx.sels.length - 1)],
    on = isPlaced(fx.id, sel.name);
  const icon = fx.sport === 'For You' ? D.fyIcon[fx.id] || 'Football' : fx.sport;
  const h = pmHistory(fx.id);
  const bet = `data-act="bet" data-fx="${fx.id}" data-sn="${esc(sel.name)}" data-o="${sel.odds}"`;
  const pills = market
    ? `<div class="bets">${fx.sels
        .map(s => {
          const p = isPlaced(fx.id, s.name);
          return `<button class="bet squish" data-act="bet" data-fx="${fx.id}" data-sn="${esc(s.name)}" data-o="${s.odds}" aria-pressed="${p}" aria-label="Bet £1 on ${esc(s.name)} at ${frac(s.odds)}"><span class="n">${p ? esc(s.name) : '£1 bet ' + esc(s.name)}</span><span class="o">→ ${money(s.odds)}</span></button>`;
        })
        .join('')}</div>`
    : '';
  const hero = market
    ? ''
    : `<div class="hero" role="img" aria-label="£1 bet returns ${money(sel.odds)}"><div><svg class="stakecoin" viewBox="0 0 42 42" aria-hidden="true"><polygon points="21,0 31.5,2.8 39.2,10.5 42,21 39.2,31.5 31.5,39.2 21,42 10.5,39.2 2.8,31.5 0,21 2.8,10.5 10.5,2.8"/><circle cx="21" cy="21" r="15"/><text x="21" y="26">£1</text></svg><span>returns</span></div><b style="font-size:${Math.min(96, Math.floor(420 / returnFigure(sel.odds).length))}px">${returnFigure(sel.odds)}</b></div>`;
  return `<article class="card">
    <div class="meta"><span class="badge" >${sportIcon(icon) || '<i></i>'}${esc(icon)}</span><span class="mk">${esc(fx.market)}</span></div>
    <div class="pmh"><h3>${esc(h.fx.match)}</h3><p>${esc(KICK.label(h.fx.time))} · ${esc(h.fx.league)}</p>
    </div><button class="ohist squish" data-act="odds" data-fx="${fx.id}">${I.trend}Odds history</button>
    <div class="grow"></div>
    <h2 class="headline">${esc(sel.line)}</h2>
    <div class="grow"></div>
    ${hero}${pills}
    <div class="grow"></div>
    <div class="foot"><div class="price"><b>${frac(sel.odds)}</b><span>odds</span></div>
      <div class="rail"><button class="rl" data-act="share" data-fx="${fx.id}">${I.share}<span>Share</span></button>
        <button class="rl ${liked ? 'liked' : ''}" data-act="like" data-fx="${fx.id}" aria-pressed="${liked}" aria-label="Like">${liked ? I.heartf : I.heart}<span>${fx.likes + (liked ? 1 : 0)}</span></button>
        ${market ? '' : `<button class="rl squish ${on ? 'on' : ''}" ${bet} aria-pressed="${on}">${on ? I.chkfill : I.pound}<span>${on ? 'Placed' : '£1 bet'}</span></button>`}</div></div>
  </article>`;
}
function gameCard(game) {
  const g = GAMES[game];
  return `<article class="card game">
    <div class="meta"><span class="badge" style="color:var(--brand-text);background:#A6BE4726">${GI[game]}Mini Game</span>
      ${g.friend ? `<button class="friend" data-act="friendgame" data-v="${game}">${GI.friends}Play a friend</button>` : '<span class="mk">Instant</span>'}</div>
    <h2 class="gtitle">${g.title}</h2><p class="pitch">${g.pitch}</p>
    <div class="gbody" data-game="${game}" data-own></div></article>`;
}
function drawCharts() {
  $$('canvas.chart').forEach(cv => {
    const w = cv.offsetWidth,
      h = cv.offsetHeight;
    if (!w || !h) return;
    const { series } = pmHistory(cv.dataset.fx),
      pos = S.chart[cv.dataset.fx] ?? 89,
      dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const n = series[0].length;
    let lo = 1,
      hi = 0;
    series.forEach(s =>
      s.forEach(p => {
        lo = Math.min(lo, p);
        hi = Math.max(hi, p);
      }),
    );
    const span = Math.max(0.08, hi - lo);
    lo = Math.max(0, lo - span * 0.15);
    hi = Math.min(1, hi + span * 0.15);
    const y = p => h - ((p - lo) / (hi - lo)) * h,
      x = i => (w * i) / (n - 1);
    c.strokeStyle = getComputedStyle(cv).color;
    c.lineWidth = 0.5;
    c.globalAlpha = 0.18;
    for (const gp of [0.25, 0.5, 0.75])
      if (gp > lo && gp < hi) {
        c.beginPath();
        c.moveTo(0, y(gp));
        c.lineTo(w, y(gp));
        c.stroke();
      }
    c.globalAlpha = 1;
    c.lineWidth = 2;
    c.lineJoin = 'round';
    series.forEach((s, si) => {
      const col = PMC[si % PMC.length];
      c.strokeStyle = col;
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i <= pos; i++) i ? c.lineTo(x(i), y(s[i])) : c.moveTo(x(i), y(s[i]));
      c.stroke();
      c.beginPath();
      c.arc(x(pos), y(s[pos]), 3, 0, 7);
      c.fill();
    });
  });
}
let feedPager,
  friendPager,
  feedList = [];
function renderForYou() {
  const icon = sportIcon(S.sport);
  morph(
    $('#fy-head'),
    `${dropdown(
      'sport',
      S.sport,
      S.sport,
      icon,
      [...D.sportsList, MINI].map(s => [s, s]),
    )}
    <img class="logo" src="../logo.svg" alt="prpht">
    <div class="right">${balance()}${acctBtn()}</div>`,
  );
  feedList = feedSlots();
  $('#feed-empty').hidden = feedList.length > 0;
  feedPager.set(
    `${S.sport}:${S.feedVersion}`,
    feedList.map(s => (s.fx ? fixtureCard(s.fx) : gameCard(s.game))),
  );
}
const currentSlot = () => feedList[feedPager.at(feedPager.index)];
const gameOnScreen = game => S.page === 0 && currentSlot()?.game === game;
function onFeedIndex() {
  if (currentSlot()?.game !== 'multiplier') Crash.suspend();
}

/* ===== Bet slip: the sportsbook board ===== */
function pageSlip() {
  const groups = S.board.filter(g => !S.filter || g.sport === S.filter);
  const sports = S.board.map(g => [g.sport, g.sport]);
  const oddsBtn = (fx, pick) => {
    const on = isPlaced(fx, pick.sel.name);
    return `<button class="odd squish" data-act="bet" data-fx="${fx}" data-sn="${esc(pick.sel.name)}" data-o="${pick.sel.odds}" aria-pressed="${on}" aria-label="Bet £1 on ${esc(pick.sel.name)} at ${frac(pick.sel.odds)}"><span>${esc(pick.label)}</span><b>${frac(pick.sel.odds)}</b></button>`;
  };
  const block = (fx, m) =>
    `<div class="mkt" data-key="${esc(m.name)}"><small>${esc(m.name)}</small><div class="odds ${m.picks.length <= 3 ? 'row' : 'grid'}">${m.picks.map(p => oddsBtn(fx, p)).join('')}</div></div>`;
  const card = e => {
    const fx = e.fixture,
      open = S.open.has(fx.id),
      extra = e.markets.length - 1;
    return `<article class="match mgcard" data-key="${fx.id}"><div class="mtop">${/today|tonight/i.test(fx.time) ? '<span class="live"><i></i>IN-PLAY</span>' : ''}<span>${esc(KICK.label(fx.time))}</span><em>${e.markets.length} market${e.markets.length === 1 ? '' : 's'}</em></div>
      <h3>${esc(fx.match)}</h3>${(open ? e.markets : e.markets.slice(0, 1)).map(m => block(fx.id, m)).join('')}
      ${extra ? `<button class="more" data-act="more" data-id="${fx.id}" aria-expanded="${open}">${open ? 'Fewer markets' : `+${extra} more markets`}${open ? I.chevU : I.chevD}</button>` : ''}</article>`;
  };
  return `<div class="sbh">${dropdown('filter', S.filter, S.filter || 'All sports', S.filter ? sportIcon(S.filter) : I.trophy, [['', 'All sports'], ...sports])}
      <span class="count">${groups.reduce((n, g) => n + g.count, 0)} events</span>${balance()}${acctBtn()}</div>
    <div class="vscroll board-list ${slipBarVisible() ? 'barred' : ''}">${groups
      .map(
        g => `<section data-key="${esc(g.sport)}"><div class="sph">${sportIcon(g.sport)}<h2>${esc(g.sport)}</h2><span>${g.count}</span></div>
      ${g.leagues.map(l => `<div class="league" data-key="${esc(l.league)}"><small>${esc(l.league)}</small>${l.events.map(card).join('')}</div>`).join('')}</section>`,
      )
      .join('')}</div>`;
}
const slipCap = chev =>
  `<b class="n">${S.bets.length}</b><span class="t">Bet slip</span><span class="s">${money(totalStake())} · Returns ${money(totalReturns())}</span>${chev}`;
function renderSlipBar() {
  const el = $('#slipbar'),
    on = slipBarVisible();
  el.classList.toggle('on', on);
  el.inert = !on;
  morph(el, slipCap(I.chevU));
  el.setAttribute('aria-label', `Bet slip, ${S.bets.length} selections, returns ${money(totalReturns())}`);
}
/* 0 means that bet is left out, so its slider starts at 0 only where something else is being placed. */
const stakeSlider = (id, value, min, label) =>
  `<div class="stake"><input type="range" min="${min}" max="1" step="0.05" value="${value}" data-id="${esc(id)}" aria-label="${esc(label)}" aria-valuetext="${value ? money(value) : 'Not placed'}" style="--v:${((value - min) / (1 - min)) * 100}%" ${S.simulating ? 'disabled' : ''}><output class="${value ? '' : 'none'}">${value ? money(value) : 'None'}</output></div>`;
function accaRow() {
  if (!hasAcca()) return '';
  const stake = accaStake();
  return `<div class="acca" data-key="acca"><div class="t"><div><b>${S.bets.length}-fold Accumulator</b><span>All ${S.bets.length} must win</span></div>
    <div class="r"><b class="o">${frac(accaOdds())}</b><span>${stake ? `Returns ${money(accaOdds() * stake)}` : 'Not placed'}</span></div></div>${S.settled ? '' : stakeSlider('acca', stake, 0, 'Accumulator stake')}</div>`;
}
function slipRow(b) {
  const right = b.outcome
    ? b.outcome.won
      ? `<div class="res good"><b>WON</b>${single(b) ? `<span>+${money(b.outcome.ret)}</span>` : ''}</div>`
      : `<div class="res"><b class="bad">LOST</b>${single(b) ? `<span class="sec">-${money(single(b))}</span>` : ''}</div>`
    : `<span class="od">${frac(b.odds)}</span><button class="x" data-act="rm" data-id="${esc(b.id)}" aria-label="Remove ${esc(b.selection)}" style="${S.simulating ? 'opacity:0;pointer-events:none' : ''}">${I.xfill}</button>`;
  const slider = b.outcome ? '' : stakeSlider(b.id, single(b), hasAcca() ? 0 : 0.05, `Single stake for ${b.selection}`);
  return `<div class="slip-row ${b.outcome ? (b.outcome.won ? 'won' : 'lost') : ''}" data-key="${esc(b.id)}"><div class="t"><div class="m"><b>${esc(b.selection)}</b><span>${esc(b.match)}</span></div>${right}</div>${slider}</div>`;
}
SLIDES.slip = () => runSimulation();
function sheetSlip() {
  const empty = !S.bets.length;
  const list = empty
    ? `<div class="slip-empty">${I.docsrch}<b>Your slip is empty</b><p>Tap any price on the board to add it.</p></div>`
    : `<div class="slip-h"><small>${hasAcca() ? 'ACCUMULATOR' : 'SINGLE'}</small><button data-act="clear">Clear all</button></div>${accaRow()}
      ${hasAcca() ? '<div class="slip-h"><small>SINGLES · OPTIONAL</small></div>' : ''}${S.bets.map(slipRow).join('')}`;
  const label = S.simulating
    ? '<span class="spin"></span>Simulating…'
    : S.settled
      ? 'Bet again'
      : !empty && !totalStake()
        ? 'Choose a stake'
        : `Place bets · ${money(totalStake())}`;
  const foot = S.note
    ? `<div class="note ${S.note.net >= 0 ? 'good' : 'bad'}">${S.note.net >= 0 ? `You won ${money(S.note.returned)} · up ${money(S.note.net)}` : `Lost ${money(Math.abs(S.note.net))} · returned ${money(S.note.returned)}`}</div>`
    : `<div class="fine">Stakes snap to the 5p grid · £1 max. Bet responsibly. 18+.</div>`;
  return `<button class="slipcap" data-act="close" data-grab aria-label="Close bet slip">${slipCap(I.chevD)}</button>
    <div class="sheet-body slip-list" data-key="list">${list}</div>
    <div class="place" data-key="place"><div class="tot"><span>Total stake</span><b>${money(totalStake())}</b></div>
      ${faultHTML()}${
        S.simulating || S.settled || empty || !totalStake()
          ? `<button class="go squish" data-key="go" data-act="place" ${S.simulating || ((empty || !totalStake()) && !S.settled) ? 'disabled' : ''}>${label}</button>`
          : slideHTML('slip', `Slide to place · ${money(totalStake())}`)
      }${foot}</div>`;
}

/* ===== Fixtures: the run-in map ===== */
const MAP = { sp: 220, pb: 152, pt: 84, amp: 25 };
/* Larger text needs more room between fixtures, as does a narrow phone where names take more lines, and a straighter path so names stay on screen. */
function sizeMap() {
  const k = Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 17);
  Object.assign(MAP, {
    sp: 220 + 180 * (k - 1) + (innerWidth < 350 ? 30 : 0),
    pb: 152 + 90 * (k - 1),
    amp: Math.max(0, 25 - 20 * (k - 1)),
  });
}
function mapNode(pt) {
  const r = pt.row,
    people = [...new Set(r.bets.map(b => b.who))].slice(0, 5),
    isNext = pt.i === 0,
    party = S.parties[r.id],
    open = S.expanded === r.id,
    RING = 46;
  const avs = people
    .map((w, k) => {
      const ang = ((-140 + k * (260 / Math.max(1, people.length - 1))) * Math.PI) / 180;
      return `<span class="ringav" style="transform:translate(calc(-50% + ${(Math.cos(ang) * RING).toFixed(1)}px),calc(-50% + ${(Math.sin(ang) * RING).toFixed(1)}px))">${avatar(w, 24)}</span>`;
    })
    .join('');
  return `<div class="node" data-key="${r.id}" style="left:${pt.x}%;top:${pt.y}px"><button data-act="fx" data-id="${esc(r.id)}" aria-expanded="${open}" aria-label="${esc(r.match)}, ${r.bets.length} bets">
    <span class="orb">${isNext ? '<span class="pulse"></span>' : ''}<span class="ring ${open ? 'open' : ''}"></span><span class="glow"></span>
    <span class="orbl"><b>${r.bets.length}</b><small>${r.bets.length === 1 ? 'bet' : 'bets'}</small></span>${avs}</span>
    <span class="nl"><i class="${isNext ? 'nx' : ''}">${isNext ? 'Next up' : esc(KICK.label(r.info.time))}</i><b>${esc(r.match)}</b>${party ? '<em>● Watch party</em>' : ''}</span></button></div>`;
}
/* One rule per day with fixtures; heavier when the week or month turns over. */
function mapRules(pts, mapH) {
  let prev = null;
  const week = d => {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    return m.toDateString();
  };
  return pts
    .map((p, i) => {
      const day = KICK.date(p.row.info.time);
      if (!day || (prev && prev.toDateString() === day.toDateString())) return '';
      const kind = !prev
        ? 'day'
        : prev.getMonth() !== day.getMonth()
          ? 'month'
          : week(prev) !== week(day)
            ? 'week'
            : 'day';
      prev = day;
      const stamp = KICK.stamp(day).toUpperCase(),
        diff = KICK.dayDiff(day);
      const text = diff === 0 ? `TODAY · ${stamp}` : diff === 1 ? `TOMORROW · ${stamp}` : stamp;
      const label =
        kind === 'week'
          ? `WEEK OF ${text}`
          : kind === 'month'
            ? `<b>${day.toLocaleDateString('en-GB', { month: 'long' }).toUpperCase()}</b>${text}`
            : text;
      const y = i === 0 ? mapH - 46 : (p.y + pts[i - 1].y) / 2;
      return `<div class="rule ${kind}" data-key="rule-${p.row.id}" style="top:${y}px"><i></i><span>${label}</span><i></i></div>`;
    })
    .join('');
}
function mapExpanded(rows) {
  const r = rows.find(p => p.id === S.expanded);
  if (!r) return '';
  const party = S.parties[r.id],
    youIn = party && party.going.includes('You');
  const partyHTML = party
    ? `<div class="party"><small>Watch party</small><b>${esc(party.where)}</b><span>${esc(party.when)} · ${party.going.length} going</span>
        <div class="two"><button class="${youIn ? 'ghost' : 'solid'}" data-act="going" data-id="${esc(r.id)}">${youIn ? "You're going" : "I'm in"}</button><button class="ghost" data-act="partychat" data-id="${esc(r.id)}">Group chat</button></div></div>`
    : `<button class="outline wide" data-act="organise" data-id="${esc(r.id)}">Organise watch party</button>`;
  const bets = r.bets.length
    ? `<div class="mxbets">${r.bets
        .map(b => {
          const on = isPlaced(b.matchId, b.selection);
          return `<div class="fb">${avatar(b.who, 24)}<div class="m"><b>${esc(b.who)} · ${esc(b.selection)}</b><span>${esc(b.line)}</span></div>
      <b class="good" style="font-size:.6471rem">${frac(b.odds)}</b><button class="mini ${on ? 'done' : ''}" data-act="copy" data-i="${b.idx}">${on ? 'Copied' : 'Copy'}</button></div>`;
        })
        .join('')}</div>`
    : `<p class="sec" style="font-size:.7059rem">No bets from your friends yet</p>`;
  return `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(r.match)}">
    <div class="mxh"><span>${esc(r.info.league)}</span><span class="bt">${esc(KICK.label(r.info.time))}</span></div><h3>${esc(r.match)}</h3>${partyHTML}${bets}
    <button class="calbtn" data-act="calendar" data-id="${esc(r.id)}">${I.cal}Add to calendar</button>
    <button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
}
function pageFixtures() {
  sizeMap();
  const rows = clusters(),
    n = rows.length,
    mapH = MAP.pb + MAP.pt + Math.max(0, n - 1) * MAP.sp;
  const pts = rows.map((r, i) => ({
    x: 50 + MAP.amp * Math.sin(i * 1.05 + 0.5),
    y: mapH - MAP.pb - i * MAP.sp,
    row: r,
    i,
  }));
  let d = '';
  pts.forEach((pt, i) => {
    if (!i) {
      d += `M ${pt.x} ${pt.y}`;
      return;
    }
    const pv = pts[i - 1],
      k = MAP.sp * 0.45;
    d += ` C ${pv.x} ${pv.y - k}, ${pt.x} ${pt.y + k}, ${pt.x} ${pt.y}`;
  });
  const open = mapExpanded(rows);
  return `<div class="vscroll" id="fixscroll" style="flex:1" ${open ? 'inert' : ''}><div class="map" style="height:${mapH}px">
      <svg viewBox="0 0 100 ${mapH}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" class="t1"/><path d="${d}" class="t2"/></svg>
      ${mapRules(pts, mapH)}${pts.map(mapNode).join('')}</div>
      <button class="hint" data-act="custombet">${I.pluscirc}Add a custom bet to create a private event</button></div>${open}`;
}
let anchored = false;
function anchorMap() {
  const f = $('#fixscroll');
  if (!f || anchored) return;
  f.scrollTop = f.scrollHeight;
  if (S.page === 2) anchored = true;
}

/* ===== Friends ===== */
function friendCard(b, i) {
  const on = isPlaced(b.matchId, b.selection);
  return `<article class="fcard"><div class="who">${avatar(b.who, 36)}<div><b>${esc(b.who)}</b><span>${esc(b.ago)}</span></div></div><div class="grow"></div>
    <h3>${esc(b.line)}</h3><q>“${esc(b.note)}”</q><div class="grow"></div>
    <div class="foot"><div class="acts"><button class="copy squish" data-act="copy" data-i="${i}">${on ? I.check : I.copy}${on ? 'Placed' : 'Copy £1'}</button>
    <button class="rnd" data-act="sharef" data-i="${i}" aria-label="Share this bet">${I.share}</button></div>
    <div class="r"><b>${frac(b.odds)}</b><span>${esc(b.match)}</span></div></div></article>`;
}
function renderFriends() {
  friendPager.set('friends', FRIEND_BETS.map(friendCard));
  morph(
    $('#fr-msgs'),
    `<div class="msg-h"><small>MESSAGES</small><span><button class="gb" data-act="friendgame" data-v="">+ Game</button><button class="gb" data-act="newbet">+ Group bet</button></span></div>
    <div class="vscroll" style="flex:1"><div style="padding-bottom:var(--bar-h)">${S.convos
      .map(c => {
        const last = c.msgs[c.msgs.length - 1];
        return `<button class="convo" data-key="${esc(c.id)}" data-act="thread" data-id="${esc(c.id)}">${convoAvatar(c)}<div class="m"><b>${esc(c.who)}${c.group ? `<em> · ${(c.members || []).length}</em>` : ''}</b><span>${lastLine(c)}</span></div>
        <small class="ter">${esc(last ? last.t : '')}</small>${I.chevR}</button>`;
      })
      .join('')}</div></div>`,
  );
}

const TABS = ['For You', 'Bet slip', 'Fixtures', 'Friends'];
function renderBar() {
  const t = i =>
    `<button class="tab" data-act="tab" data-i="${i}" ${S.page === i ? 'aria-current="page"' : ''}><span>${TABS[i]}</span></button>`;
  morph(
    $('#bar'),
    `<div class="row">${t(0)}${t(1)}<button class="plus squish" data-act="newbet" aria-label="Create group bet"><b>${I.plus}</b></button>${t(2)}${t(3)}</div>`,
  );
}
function goPage(i) {
  S.page = i;
  $$('.page').forEach((p, n) => {
    p.classList.toggle('on', n === i);
    p.inert = n !== i;
  });
  if (i !== 0) Crash.suspend();
  if (i === 3) friendPager.touched = Date.now();
  renderAll();
  anchorMap();
}

/* ===== Render ===== */
const renderBalances = () => $$('.js-bal').forEach(e => (e.textContent = money(S.balance)));
function renderAll() {
  renderForYou();
  morph($('#p1'), pageSlip());
  morph($('#p2'), pageFixtures());
  renderFriends();
  renderSlipBar();
  renderBar();
  renderThread();
  renderOverlays();
  renderSheet();
  renderGames();
  feedPager.fit();
  renderBalances();
  drawCharts();
}
/* A game moved money or changed state: cheaper than redrawing every page. */
function gamesChanged() {
  renderGames();
  renderBalances();
  feedPager.fit();
  drawCurves();
  if (S.sheet) renderSheet();
}
function renderOverlays() {
  morph($('#overlays'), matchHTML() + pickerHTML());
  renderGames();
}

/* ===== Thread (pushed) with composer ===== */
function renderThread() {
  const host = $('#thread-host'),
    c = S.thread && convo(S.thread);
  if (!c) {
    host.textContent = '';
    return;
  }
  const msgs = c.msgs
    .map(m => {
      if (m.system) return `<div class="sysmsg"><span>${esc(m.text)}</span></div>`;
      const me = m.fromMe;
      if (m.kindBet)
        return `<div class="bub ${me ? 'me' : ''}"><div class="bb"><div class="h">${I.trophy}${esc(m.match)}</div><p>${esc(m.line)}</p><div class="f">
        <button class="pill squish" data-act="bet" data-fx="${m.matchId}" data-sn="${esc(m.selection)}" data-o="${m.odds}">${isPlaced(m.matchId, m.selection) ? 'On slip ✓' : '£1 bet ' + esc(m.selection)}</button><b>${frac(m.odds)}</b></div></div></div>`;
      const sender = !me && c.group && m.who ? `<small class="who">${esc(m.who)}</small>` : '';
      return `<div class="bub ${me ? 'me' : ''}"><div class="tcol">${sender}<div class="tb" style="${me ? `background:${c.color}d9` : ''}">${esc(m.text)}</div><small class="ts">${esc(m.t || '')}</small></div></div>`;
    })
    .join('');
  const games = c.group
    ? ''
    : `<div class="tgames" data-key="games"><div class="chips-row"><small>PLAY</small>${['blackjack', 'farkle'].map(k => `<button class="friend" data-act="challenge" data-who="${esc(c.who)}" data-v="${k}" aria-label="Challenge ${esc(c.who)} to ${GAMES[k].title}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
    ${H2H.openWith(c.who)
      .map(
        m =>
          `<button class="openm" data-act="playmatch" data-id="${m.id}"><i>${GI[m.game]}</i><span><b>${GAMES[m.game].title} · waiting on you</b><small>${money(m.stake)} each · pot ${money(m.stake * 2)}</small></span><em>Play</em></button>`,
      )
      .join('')}</div>`;
  const fresh = !$('.thread-v', host),
    count = c.msgs.length,
    body0 = $('[data-th]', host);
  const grew = body0 && +body0.dataset.n !== count;
  morph(
    host,
    `<div class="push thread-v"><div class="nav"><button class="nb l" data-act="back" aria-label="Back">${I.chevL}</button><h2>${convoAvatar(c, 28)}${esc(c.who)}</h2><span></span></div>
    ${games}<div class="sheet-body" data-key="msgs" data-th data-n="${count}" style="flex:1;padding:0"><div class="thread">${msgs}</div></div>
    <form class="composer" id="composer" data-key="composer"><input id="msg-in" type="text" placeholder="Message" autocomplete="off" aria-label="Message"><button type="submit" class="send" aria-label="Send">${I.up}</button></form></div>`,
  );
  const body = $('[data-th]', host);
  if (fresh || grew) body.scrollTop = body.scrollHeight;
}
function sendMessage() {
  const i = $('#msg-in'),
    text = i?.value.trim(),
    c = convo(S.thread);
  if (!text || !c) return;
  c.msgs.push({ fromMe: true, text, t: nowLabel() });
  i.value = '';
  renderAll();
  i.focus();
}
function closeThread() {
  const v = $('.thread-v');
  if (!v) return;
  v.classList.add('out');
  setTimeout(() => {
    S.thread = null;
    renderThread();
  }, 280);
}
function openThread(id) {
  if (S.sheet) closeSheet();
  S.thread = id;
  renderThread();
}

/* ===== Sheets ===== */
const formSec = (h, body, f) =>
  `${h ? `<div class="sec-h">${h}</div>` : '<div style="height:16px"></div>'}<div class="group">${body}</div>${f ? `<div class="sec-f">${f}</div>` : ''}`;
const kv = (k, v) =>
  `<div class="rw"><span>${k}</span><span class="grow"></span><span class="val">${esc(v)}</span></div>`;
function sheetAccount() {
  const hist = S.history
    .slice(0, 30)
    .map(
      h => `<div class="rw hist"><div class="grow"><b>${esc(h.label)}</b><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.type)} · ${esc(h.match)}</span></div>
    <div class="r"><b class="${h.won ? 'good' : 'bad'}">${h.won ? '+' + money(h.returns) : '-' + money(h.stake)}</b><span>${frac(h.odds)}</span></div></div>`,
    )
    .join('');
  const sw = S.sweeps
    .map(s => {
      const me = s.entrants.find(e => e.who === 'You');
      return `<button class="rw" data-act="sweep" data-id="${s.id}"><div class="grow"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:.8235rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</b><b style="font-size:.7647rem;color:var(--brand-text)">${money(sweepPot(s))}</b></div>
    <small>${esc(s.event)} · hosted by ${esc(s.host)} · ${s.entrants.length} entrants</small>${me ? `<small class="good" style="font-weight:700;display:flex;gap:4px;align-items:center">${I.seal}You're in${me.pick ? ' — ' + esc(me.pick) : ''}</small>` : ''}</div><span class="ter chev2">${I.chevR}</span></button>`;
    })
    .join('');
  const prof = pl(),
    won = S.history.filter(h => h.won).length;
  const seg = ['system', 'light', 'dark']
    .map(v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`)
    .join('');
  return `<div class="group" style="margin-top:16px"><div class="rw" style="padding:14px 16px">${disc('LP', '#A6BE47', 54)}<div><b style="font-size:1rem">Luke P</b><small>@mdrnprblms · Member since Jul 2026</small></div></div></div>
    ${formSec('Balance', `<div class="rw" style="display:block"><div class="big js-bal">${money(S.balance)}</div><div style="font-size:.7059rem;font-weight:700;margin-top:4px" class="${prof >= 0 ? 'good' : 'bad'}">Profit / loss: ${money(prof)}</div></div>`, 'Demo only. £ here is pretend money: nothing can be paid in or taken out.')}
    ${formSec('Stats', `<div class="rw stats"><div><b>${S.history.length}</b><span>Placed</span></div><div><b>${won}</b><span>Won</span></div><div><b>${S.history.length ? Math.round((won / S.history.length) * 100) + '%' : '–'}</b><span>Win rate</span></div></div>`)}
    ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>`)}
    ${formSec('Group bets', sw)}
    ${formSec('Bet history', (S.history.length ? '' : `<div class="rw ter" style="font-size:.7647rem">No bets yet</div>`) + hist + `<button class="rw destr" data-act="reset" style="font-size:1rem">Reset demo</button>`)}`;
}
function sheetSweep(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s) return '';
  const me = s.entrants.find(e => e.who === 'You'),
    drawn = s.status === 'drawn';
  const runners = drawn
    ? `<div class="rw" style="font-size:.7647rem;font-weight:700"><span class="${s.winner === 'You' ? 'good' : ''}">${s.winner === 'You' ? 'You won ' + money(sweepPot(s)) + '!' : esc(s.winner) + ' won ' + money(sweepPot(s))}</span></div>`
    : me
      ? `<div class="rw good" style="font-size:.7647rem;font-weight:700">${me.pick ? 'Your pick: ' + esc(me.pick) : "You're in — runners are drawn at random"}</div><button class="rw" data-act="draw" data-id="${id}"><span style="color:var(--brand-text)">Draw it</span></button>`
      : s.runners
          .map(
            r =>
              `<button class="rw" data-act="join" data-id="${id}" data-r="${esc(r)}"><span>${esc(r)}</span><span class="grow"></span><span class="ter">${I.tap}</span></button>`,
          )
          .join('') +
        `<button class="rw" data-act="join" data-id="${id}"><span style="color:var(--brand-text)">Join · £1, draw at random</span></button>`;
  return `${formSec('Details', kv('Event', s.event) + kv('Host', s.host) + kv('Pot', money(sweepPot(s))) + kv('Status', cap(s.status)), "Every £1 goes into the pot and the whole pot goes to the winner. prpht doesn't take a penny – we just run the group chat.")}
    ${s.video ? formSec('Clip', `<video src="${s.video}" controls playsinline style="display:block;width:100%;height:190px;background:#000"></video>`) : ''}
    ${formSec('Runners', runners, s.custom ? 'Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.' : '')}
    ${formSec(`Entrants (${s.entrants.length})`, s.entrants.map(e => `<div class="rw">${avatar(e.who, 28)}<span class="grow">${esc(e.who)}</span>${e.pick ? `<span class="val" style="font-size:.7647rem">${esc(e.pick)}</span>` : ''}</div>`).join(''), s.pending?.length ? `${s.pending.length} invited by text · not in the pot until they join` : '')}
    ${formSec('', `<button class="rw" data-act="sweepchat" data-id="${id}"><span style="color:var(--brand-text)">Group chat</span></button>`)}`;
}
function sheetNewBet() {
  const n = S.newBet,
    ev = D.sweepEvents[n.event];
  const q = n.custom
    ? `<div class="rw"><input type="text" data-in="question" placeholder="Your question" value="${esc(n.question)}" autocomplete="off"></div>
       <div class="rw"><input type="text" data-in="draftResp" placeholder="Answer option" value="${esc(n.draftResp)}" autocomplete="off"><button class="lnk" data-act="addresp">Add</button></div>
       ${n.responses.length ? `<div class="chips">${n.responses.map((r, i) => `<span class="ch"><span>${esc(r)}</span><button data-act="rmresp" data-i="${i}" aria-label="Remove ${esc(r)}">${I.x}</button></span>`).join('')}</div>` : ''}
       <div class="rw" style="font-size:.6471rem;color:var(--label2)">Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.</div>`
    : `<label class="rw pick"><span>Event</span><span class="grow"></span><span class="val">${esc(ev.event)}</span>${I.updown}<select data-in="event" aria-label="Event">${D.sweepEvents.map((e, i) => `<option value="${i}" ${i === n.event ? 'selected' : ''}>${esc(e.event)}</option>`).join('')}</select></label>
       <div class="rw" style="font-size:.6471rem;color:var(--label2)">Runners: ${esc(ev.runners.join(' · '))}</div>`;
  const clip = n.video
    ? `<div class="rw"><video class="thumb" src="${n.video.url}#t=0.1" muted preload="metadata"></video><div class="grow"><b style="font-size:.8235rem">Video attached</b><small>${esc(n.video.name)}</small></div><button class="ter" data-act="rmvideo" style="font-size:1.1765rem" aria-label="Remove video">${I.xfill}</button></div>`
    : `<label class="rw pick"><span style="color:var(--brand-text);font-size:1.1765rem">${I.video}</span><span>Attach video</span><input type="file" accept="video/*" data-video aria-label="Attach video"></label>`;
  return `${formSec('Name', `<div class="rw"><input type="text" data-in="name" placeholder="e.g. Office sweep" value="${esc(n.name)}" autocomplete="off"></div>`)}
    ${formSec('Question', `<div class="rw"><div class="grow">Custom question<small>Ask your own instead of picking a fixture</small></div><button class="switch" role="switch" aria-checked="${n.custom}" data-act="custom" aria-label="Custom question"></button></div>${q}`)}
    ${formSec('Clip', clip, 'Attach a video — the shout, the celebration, the reason you think this is a lock.')}
    ${formSec(
      'Invite friends',
      D.allFriends
        .map(
          f =>
            `<button class="rw" data-act="invite" data-who="${f}" aria-pressed="${n.invited.has(f)}">${avatar(f, 30)}<span class="grow">${f}</span><span style="font-size:1.2941rem;color:${n.invited.has(f) ? 'var(--accent)' : 'rgba(var(--p),.25)'}">${n.invited.has(f) ? I.chkfill : I.circle}</span></button>`,
        )
        .join('') +
        `<div class="rw"><input type="tel" data-in="draftPhone" placeholder="+44 phone number" value="${esc(n.draftPhone)}" inputmode="tel" autocomplete="off"><button class="lnk" data-act="addphone">Add</button></div>` +
        (n.phoneErr ? `<div class="rw bad" style="font-size:.7059rem" role="alert">${esc(n.phoneErr)}</div>` : '') +
        n.phones
          .map(
            (p, i) =>
              `<div class="rw" style="font-size:.7647rem">${I.phone}<span class="grow">${esc(p.display)}</span><button data-act="rmphone" data-i="${i}" class="ter" style="font-size:1.1765rem" aria-label="Remove ${esc(p.display)}">${I.xfill}</button></div>`,
          )
          .join(''),
      'Invited by text · not in the pot until they join.',
    )}
    ${formSec('', `<button class="rw cta" data-act="create">Create group bet · £1</button>`, '£1 flat entry · the whole pot goes to the winner · 0% fees.')}`;
}
function sheetShare() {
  return `<div class="shline"><small>Sharing</small><b>${esc(S.share.line)}</b></div>
    <div class="shgrid">${S.convos.map(c => `<button data-act="shareto" data-id="${esc(c.id)}">${convoAvatar(c)}<span>${esc(c.who.length > 14 ? c.who.slice(0, 13) + '…' : c.who)}</span></button>`).join('')}</div>`;
}
const SHEETS = {
  account: { title: 'Account', right: 'Done', label: 'Account', body: sheetAccount },
  newbet: {
    title: 'New group bet',
    left: 'Cancel',
    label: 'New group bet',
    body: sheetNewBet,
    discard: 'Discard this group bet?',
    dirty: () => {
      const n = S.newBet;
      return (
        !!n &&
        !!(
          n.name.trim() ||
          n.question.trim() ||
          n.draftResp.trim() ||
          n.responses.length ||
          n.invited.size ||
          n.phones.length ||
          n.draftPhone.trim() ||
          n.video
        )
      );
    },
  },
  share: { title: 'Send to', right: 'Done', label: 'Share bet', cls: 'half', body: sheetShare },
  odds: { title: 'Odds history', right: 'Done', label: 'Odds history', cls: 'half', body: sheetOdds },
  slip: { label: 'Bet slip', cls: 'slip' },
};
function sheetShell() {
  const sh = S.sheet,
    cfg = SHEETS[sh.type];
  if (sh.type === 'slip') return sheetSlip();
  const sub = sh.nav[0];
  const pushed = sub
    ? `<div class="push sheet-pushed" data-key="push"><div class="nav"><button class="nb l" data-act="subback">${I.chevL}${cfg.title}</button><h2>${esc(S.sweeps.find(s => s.id === sub)?.name || '')}</h2><span></span></div><div class="sheet-body">${sheetSweep(sub)}</div></div>`
    : '';
  return `<div class="nav" data-grab data-key="nav"><span class="l">${cfg.left ? `<button class="nb" data-act="close">${cfg.left}</button>` : ''}</span><h2>${cfg.title}</h2><span class="r">${cfg.right ? `<button class="nb b" data-act="close">${cfg.right}</button>` : ''}</span></div>
    <div class="sheet-body" data-key="main">${cfg.body()}</div>${faultHTML()}${pushed}`;
}
function renderSheet() {
  const host = $('#sheets');
  if (host.dataset.closing) return;
  if (!S.sheet) {
    host.textContent = '';
    return;
  }
  const cfg = SHEETS[S.sheet.type];
  let sheet = $('.sheet', host);
  if (!sheet) {
    host.innerHTML = `<div class="scrim" data-act="close"></div><div class="sheet ${cfg.cls || ''}" role="dialog" aria-modal="true" aria-label="${cfg.label}"></div>`;
    sheet = $('.sheet', host);
    morph(sheet, sheetShell());
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        sheet.classList.add('in');
        $('.scrim', host)?.classList.add('in');
      }),
    );
    setTimeout(() => $('.nb, .slipcap', sheet)?.focus({ preventScroll: true }), 60);
    return;
  }
  morph(sheet, sheetShell());
}
function openSheet(type) {
  if (type === 'newbet') S.newBet = newDraft();
  S.sheet = { type, nav: [] };
  S.fault = '';
  const host = $('#sheets');
  host.dataset.closing = '';
  host.textContent = '';
  renderSheet();
}
/* Closing by hand. Asks first when something has been written and not sent. */
async function dismissSheet() {
  const cfg = S.sheet && SHEETS[S.sheet.type];
  if (
    cfg?.dirty?.() &&
    !(await ask({ title: cfg.discard, action: 'Discard', cancel: 'Keep editing', destructive: true }))
  )
    return;
  closeSheet();
}
document.addEventListener(
  'click',
  e => {
    if (S.fault && e.target.closest('#sheets button')) S.fault = '';
  },
  true,
);
document.addEventListener('input', e => {
  if (S.fault && e.target.closest('#sheets')) {
    S.fault = '';
    $$('#sheets .fault').forEach(p => p.remove());
  }
});
function closeSheet() {
  const host = $('#sheets'),
    sheet = $('.sheet', host);
  if (!sheet) return;
  host.dataset.closing = '1';
  sheet.style.removeProperty('--drag');
  sheet.classList.remove('in', 'dragging');
  $('.scrim', host).classList.remove('in');
  setTimeout(() => {
    if (!host.dataset.closing) return;
    S.sheet = null;
    host.dataset.closing = '';
    host.textContent = '';
  }, 400);
}
function shareBet(data) {
  S.share = data;
  openSheet('share');
}

/* Drag-to-dismiss on the sheet header (swipe down) */
(() => {
  let y0 = null,
    sheet = null,
    dragged = false,
    speed = 0,
    last = 0,
    lastY = 0;
  document.addEventListener('pointerdown', e => {
    dragged = false;
    const g = e.target.closest('[data-grab]');
    if (!g || e.target.closest('button:not([data-grab])')) return;
    sheet = g.closest('.sheet');
    if (!sheet || $('#sheets').dataset.closing) return;
    const at = new DOMMatrix(getComputedStyle(sheet).transform).m42; // still opening or settling: hold it there
    if (at > 6) {
      sheet.classList.add('dragging');
      sheet.style.setProperty('--drag', at + 'px');
    }
    y0 = e.clientY - at * scaleNow;
    speed = 0;
    last = performance.now();
    lastY = e.clientY;
  });
  document.addEventListener('pointermove', e => {
    if (y0 == null) return;
    const now = performance.now();
    if (now > last) {
      speed = ((e.clientY - lastY) / scaleNow / (now - last)) * 0.6 + speed * 0.4;
      last = now;
      lastY = e.clientY;
    }
    const d = Math.max(0, (e.clientY - y0) / scaleNow);
    if (d > 6) {
      dragged = true;
      sheet.classList.add('dragging');
      sheet.style.setProperty('--drag', d + 'px');
    }
  });
  const end = go => e => {
    if (y0 == null) return;
    const d = (e.clientY - y0) / scaleNow,
      flick = performance.now() - last < 80 ? speed : 0;
    y0 = null;
    const away = go && dragged && (flick > 0.5 ? d > 16 : d > 110 && flick > -0.3);
    sheet.classList.remove('dragging');
    sheet.style.setProperty('--drag', away && !SHEETS[S.sheet?.type]?.dirty?.() ? d + 'px' : '0px');
    if (away) dismissSheet();
  };
  document.addEventListener('pointerup', end(true));
  document.addEventListener('pointercancel', end(false));
  document.addEventListener(
    'click',
    e => {
      if (dragged && e.target.closest('[data-grab]')) {
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
})();

/* Scrub the price history: horizontal only, so a vertical drag still pages the feed. */
document.addEventListener('pointerdown', e => {
  const cv = e.target.closest('canvas.chart');
  if (!cv) return;
  const x0 = e.clientX,
    y0 = e.clientY,
    id = cv.dataset.fx;
  const set = x => {
    const r = cv.getBoundingClientRect();
    S.chart[id] = Math.round(Math.max(0, Math.min(1, (x - r.left) / r.width)) * 89);
    renderAll();
    drawCharts();
  };
  const move = ev => {
    if (Math.abs(ev.clientX - x0) >= Math.abs(ev.clientY - y0)) set(ev.clientX);
  };
  const stop = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', stop);
    document.removeEventListener('pointercancel', stop);
  };
  set(e.clientX);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
});

/* ===== Events ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act,
    d = t.dataset;
  switch (a) {
    case 'g':
      gameAction(d.g, d.a, d.v);
      break;
    case 'friendgame':
      H2H.pick(d.v);
      break;
    case 'challenge':
      H2H.challenge(d.who, d.v);
      break;
    case 'playmatch':
      H2H.play(d.id);
      break;
    case 'tab':
      goPage(+d.i);
      break;
    case 'bet':
      placeBet(d.fx, { name: d.sn, odds: +d.o });
      break;
    case 'odds':
      S.oddsFx = d.fx;
      openSheet('odds');
      drawCharts();
      break;
    case 'like':
      S.liked.has(d.fx) ? S.liked.delete(d.fx) : S.liked.add(d.fx);
      renderAll();
      break;
    case 'share':
      {
        const fx = fixture(d.fx),
          s = fx.sels[Math.min(fx.target, fx.sels.length - 1)];
        shareBet({ matchId: fx.id, selection: s.name, match: fx.match, odds: s.odds, line: s.line });
      }
      break;
    case 'sharef':
      {
        const b = FRIEND_BETS[+d.i];
        shareBet({ matchId: b.matchId, selection: b.selection, match: b.match, odds: b.odds, line: b.line });
      }
      break;
    case 'shareto':
      {
        const c = convo(d.id),
          sh = S.share;
        if (!c || !sh) break;
        c.msgs.push({
          fromMe: true,
          kindBet: true,
          matchId: sh.matchId,
          selection: sh.selection,
          match: sh.match,
          odds: sh.odds,
          line: sh.line,
          text: '',
          t: nowLabel(),
        });
        toast('Sent to ' + c.who);
        closeSheet();
        renderAll();
      }
      break;
    case 'more':
      S.open.has(d.id) ? S.open.delete(d.id) : S.open.add(d.id);
      renderAll();
      break;
    case 'slip':
      openSheet('slip');
      break;
    case 'clear':
      offSlip('Slip cleared', clearSlip);
      break;
    case 'rm':
      offSlip('Removed from your bet slip', () => removeBet(d.id));
      break;
    case 'place':
      runSimulation();
      break;
    case 'account':
      openSheet('account');
      break;
    case 'newbet':
      openSheet('newbet');
      break;
    case 'custombet':
      openSheet('newbet');
      S.newBet.custom = true;
      renderSheet();
      break;
    case 'close':
      dismissSheet();
      break;
    case 'sweep':
      S.sheet.nav = [d.id];
      renderSheet();
      break;
    case 'subback':
      {
        const p = $('.sheet-pushed');
        if (p) {
          p.classList.add('out');
          setTimeout(() => {
            if (S.sheet) S.sheet.nav = [];
            renderSheet();
          }, 280);
        }
      }
      break;
    case 'join':
      joinSweep(d.id, d.r);
      renderAll();
      break;
    case 'draw':
      drawSweep(d.id);
      renderAll();
      break;
    case 'sweepchat':
      {
        const cid = sweepChat(d.id);
        renderAll();
        if (cid) openThread(cid);
      }
      break;
    case 'theme':
      setTheme(d.v);
      renderAll();
      break;
    case 'reset':
      resetDemo();
      break;
    case 'fx':
      S.expanded = d.id && S.expanded !== d.id ? d.id : null;
      renderAll();
      break;
    case 'organise':
      organiseParty(d.id);
      renderAll();
      break;
    case 'going':
      toggleGoing(d.id);
      renderAll();
      break;
    case 'partychat':
      {
        const cid = partyChat(d.id);
        renderAll();
        if (cid) openThread(cid);
      }
      break;
    case 'calendar':
      addToCalendar(d.id);
      break;
    case 'copy':
      {
        const b = FRIEND_BETS[+d.i],
          sel = fixture(b.matchId)?.sels.find(s => s.name === b.selection) || { name: b.selection, odds: b.odds };
        placeBet(b.matchId, sel);
        if (t.classList.contains('mini')) toast(`Copied ${b.who}'s bet`);
      }
      break;
    case 'thread':
      openThread(d.id);
      break;
    case 'back':
      closeThread();
      break;
    case 'custom':
      S.newBet.custom = !S.newBet.custom;
      renderSheet();
      break;
    case 'invite':
      S.newBet.invited.has(d.who) ? S.newBet.invited.delete(d.who) : S.newBet.invited.add(d.who);
      renderSheet();
      break;
    case 'rmvideo':
      URL.revokeObjectURL(S.newBet.video.url);
      S.newBet.video = null;
      renderSheet();
      break;
    case 'addresp':
      {
        const n = S.newBet,
          v = n.draftResp.replace(/\s+/g, ' ').trim();
        if (!v) break;
        if (n.responses.some(r => r.toLowerCase() === v.toLowerCase())) {
          fault('Already added');
          break;
        }
        if (n.responses.length >= 8) {
          fault('Eight answers max');
          break;
        }
        n.responses.push(v);
        n.draftResp = '';
        const i = $('[data-in=draftResp]');
        if (i) i.value = '';
        renderSheet();
      }
      break;
    case 'rmresp':
      S.newBet.responses.splice(+d.i, 1);
      renderSheet();
      break;
    case 'addphone':
      {
        const n = S.newBet,
          v = n.draftPhone.trim();
        if (!v) n.phoneErr = 'Enter a number first';
        else {
          const key = normalisePhone(v);
          if (!key) n.phoneErr = "That doesn't look like a phone number";
          else if (n.phones.some(p => p.key === key)) n.phoneErr = 'Already invited';
          else {
            n.phones.push({ display: v, key });
            n.draftPhone = '';
            n.phoneErr = '';
            const i = $('[data-in=draftPhone]');
            if (i) i.value = '';
          }
        }
        renderSheet();
      }
      break;
    case 'rmphone':
      S.newBet.phones.splice(+d.i, 1);
      renderSheet();
      break;
    case 'create':
      if (createGroupBet()) {
        closeSheet();
        renderAll();
      } else renderSheet();
      break;
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'composer') {
    e.preventDefault();
    sendMessage();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.sel === 'sport') {
    S.sport = t.value;
    Crash.suspend();
    renderAll();
  }
  if (t.dataset.sel === 'filter') {
    S.filter = t.value;
    renderAll();
    $('.board-list').scrollTop = 0;
  }
  if (t.matches('[data-video]') && t.files[0] && S.newBet) {
    S.newBet.video = { url: URL.createObjectURL(t.files[0]), name: t.files[0].name };
    renderSheet();
  }
});
document.addEventListener('input', e => {
  const r = e.target;
  if (r.matches('input[type=range]')) {
    if (S.simulating) return;
    const stake = Math.min(1, Math.max(0, Math.round(+r.value * 20) / 20));
    if (r.dataset.id === 'acca') S.accaStake = stake;
    else {
      const b = S.bets.find(x => x.id === r.dataset.id);
      if (!b) return;
      b.stake = stake;
    }
    renderSheet();
    renderSlipBar();
    return;
  }
  const k = r.dataset.in;
  if (!k || !S.newBet) return;
  if (k === 'event') {
    S.newBet.event = +r.value;
    renderSheet();
  } else S.newBet[k] = r.value;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (H2H.picker) H2H.cancel();
    else if (S.sheet) dismissSheet();
    else if (H2H.open) H2H.close();
    else if (S.expanded) {
      S.expanded = null;
      renderAll();
    } else if (S.thread) closeThread();
  }
  if (e.key === 'Enter' && e.target.matches?.('[data-in=draftResp]')) {
    e.preventDefault();
    $('[data-act=addresp]')?.click();
  }
  if (e.key === 'Enter' && e.target.matches?.('[data-in=draftPhone]')) {
    e.preventDefault();
    $('[data-act=addphone]')?.click();
  }
});

/* ===== Fit device to the window (desktop frame) ===== */
let scaleNow = 1;
function fit() {
  const dev = $('#device'),
    box = $('#fit');
  if (document.body.classList.contains('app') || matchMedia('(max-width:520px),(max-height:620px)').matches) {
    scaleNow = 1;
    box.style.width = box.style.height = '';
    dev.style.transform = '';
    return;
  }
  const s = Math.min(1, (innerHeight - 56) / 852, (innerWidth - 56) / 393);
  scaleNow = s;
  box.style.width = 393 * s + 'px';
  box.style.height = 852 * s + 'px';
  dev.style.transform = `scale(${s})`;
}
addEventListener('resize', () => {
  fit();
  feedPager.layout(0);
  feedPager.fit();
  friendPager.layout(0);
  friendPager.fit();
  drawCharts();
});

/* ===== Background: the ambient blob field (BlobBackground.swift) ===== */
const WASH = [
  [63, 146, 114],
  [122, 134, 204],
  [61, 147, 166],
  [138, 164, 224],
];
const PAGE_TINT = [null, [61, 147, 166], [63, 146, 114], [122, 134, 204]];
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* Each sport has one colour, always the same, so the background says what the card is about.
   Anything not listed uses the card's own colour, and mini games the brand green. */
const SPORT_TINT = {
  Football: '#4CC76C',
  Basketball: '#FF9636',
  Cricket: '#FF6A5E',
  Tennis: '#EBD62A',
  Racing: '#6BA2FF',
  'Love Island': '#FF7CBC',
};
/* The card in view tints the field; lift dark colours in HSB so they read. */
function washTint([r, g, b]) {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  if (!max) return [173, 173, 173];
  const sat = (max - min) / max,
    v = Math.max(max / 255, 0.68) * 255,
    s = Math.min(sat, 0.8);
  return [r, g, b].map(c => (sat ? v * (1 - (s * (max - c)) / (max - min)) : v));
}
function cardColour() {
  if (S.page) return PAGE_TINT[S.page];
  const fx = currentSlot()?.fx;
  return hexRGB(SPORT_TINT[fx?.sport] || fx?.color || '#A6BE47');
}
const hash = (ix, iy) => {
  let n = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  n ^= n >>> 15;
  return (n >>> 0) / 4294967295;
};
const fade = t => t * t * (3 - 2 * t);
function noise2(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = fade(x - ix),
    fy = fade(y - iy);
  const a = hash(ix, iy),
    b = hash(ix + 1, iy),
    c = hash(ix, iy + 1),
    d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y) {
  let v = 0,
    amp = 0.5,
    f = 1;
  for (let i = 0; i < 3; i++) {
    v += amp * noise2(x * f, y * f);
    f *= 2;
    amp *= 0.5;
  }
  return v / 0.875;
}
const sstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const W = 64,
  H = 132;
let blobCtx,
  img,
  tintNow = null,
  paintedAt = 0;
function paintBlob(ms) {
  const ts = ms / 1000,
    t = ts * 0.175,
    dt = Math.min(0.25, Math.max(0, (ms - paintedAt) / 1000));
  paintedAt = ms;
  const target = washTint(cardColour());
  tintNow = tintNow && !reduceMotion ? mix(tintNow, target, 1 - Math.exp(-dt / 0.32)) : target;
  const ring = phase => {
    const ph = ((Math.sin(ts * 0.075 + phase * 2.1) + 1) / 2) * (WASH.length - 1),
      i0 = Math.floor(ph);
    return mix(WASH[i0], WASH[Math.min(i0 + 1, WASH.length - 1)], ph - i0);
  };
  const dark = isDark(),
    white = [255, 255, 255],
    bg = dark ? [4, 4, 3] : [252, 244, 246];
  const stop0 = mix(
      tintNow.map(c => c * 0.62),
      ring(0),
      0.3,
    ),
    stop1 = mix(tintNow, ring(1), 0.18),
    stop2 = mix(tintNow, white, 0.25);
  const strength = dark ? 0.62 : 0.56,
    coreLift = dark ? 0.35 : 0.22,
    data = img.data;
  let p = 0;
  for (let y = 0; y < H; y++) {
    const ny = (y / H) * 3.1;
    for (let x = 0; x < W; x++, p += 4) {
      const nx = (x / W) * 1.7,
        wx = fbm(nx * 1.25 + t, ny * 1.25),
        wy = fbm(nx * 1.25 + 4.7, ny * 1.25 - t * 0.85),
        v = fbm(nx + wx * 1.9 + t * 0.6, ny + wy * 1.9);
      const a = sstep(0.5, 0.74, v) * strength;
      let out = bg;
      if (a > 0) {
        const tt = sstep(0.5, 0.86, v),
          from = tt < 0.5 ? stop0 : stop1,
          to = tt < 0.5 ? stop1 : stop2,
          k = tt < 0.5 ? tt * 2 : (tt - 0.5) * 2;
        const core = sstep(0.78, 0.9, v) * coreLift;
        for (let i = 0; i < 3; i++) {
          let c = from[i] + (to[i] - from[i]) * k;
          c += (255 - c) * core;
          data[p + i] = bg[i] + (c - bg[i]) * a;
        }
      } else {
        data[p] = out[0];
        data[p + 1] = out[1];
        data[p + 2] = out[2];
      }
      data[p + 3] = 255;
    }
  }
  blobCtx.putImageData(img, 0, 0);
}
function loop(ms) {
  if (ms - paintedAt >= 66 && !H2H.open && S.sheet?.type !== 'newbet') paintBlob(ms);
  requestAnimationFrame(loop);
}
const grainSVG = f =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${f}' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`)}")`;

/* ===== Boot ===== */
(() => {
  let saved = 'system';
  try {
    saved = localStorage.getItem('prpht-theme') || 'system';
  } catch {}
  const q = new URLSearchParams(location.search).get('theme');
  if (q === 'dark' || q === 'light') {
    S.theme = q;
    document.documentElement.dataset.theme = q;
  } else setTheme(saved);
  blobCtx = $('#blob').getContext('2d');
  img = blobCtx.createImageData(W, H);
  feedPager = new Pager($('#feed'), { wraps: true, onIndex: () => onFeedIndex() });
  friendPager = new Pager($('#fr-feed'));
  rebuildFeed();
  fit();
  $$('.page').forEach((p, n) => (p.inert = n !== 0));
  renderAll();
  anchorMap();
  useLayers();
  $('#grain').style.backgroundImage = grainSVG(1.2);
  if (reduceMotion) setInterval(() => paintBlob(performance.now()), 1000);
  else requestAnimationFrame(loop);
  /* Friends carousel moves itself along while it is the page on screen. */
  setInterval(() => {
    if (
      reduceMotion ||
      S.page !== 3 ||
      S.thread ||
      S.sheet ||
      H2H.open ||
      H2H.picker ||
      Date.now() - friendPager.touched < 5000
    )
      return;
    friendPager.touched = Date.now();
    friendPager.go((friendPager.index + 1) % friendPager.count);
  }, 1000);
  document.fonts?.ready.then(() => {
    renderAll();
    anchored = false;
    anchorMap();
  });
})();
