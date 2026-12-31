/* How a game ends: a win throws coins and counts up what came back, a loss lands hard and falls away, a tie meets in the
   middle. It plays over whatever is on screen, takes no taps, and the next touch clears it. */
import { money } from './rules.js';
import { $, esc, reduceMotion } from './helpers.js';

const LENGTH = { won: 2500, lost: 2100, tie: 1700 },
  WORDS = { won: 'You win', lost: 'You lose', tie: 'Tie' };
let now = null; // the one playing

/** `stake` and `returns` are in pounds. With no stake no amount is shown, and `coins: false` throws plain confetti.
    @param {{ result: string, word?: string, stake?: number, returns?: number, coins?: boolean }} what */
export function finale({ result, word = '', stake = 0, returns = 0, coins: pounds = true }) {
  const part = result === 'lost' && returns > 0, // some of the stake came back: said quietly, like a tie
    kind = part ? 'tie' : result === 'won' || result === 'lost' ? result : 'tie',
    text = part ? `${money(returns)} back` : word || WORDS[kind],
    amount = kind === 'won' ? returns : kind === 'lost' ? stake - returns : 0;
  now?.end();
  const el = document.createElement('div');
  el.className = `finale ${kind} ${reduceMotion ? 'still' : ''}`;
  el.setAttribute('aria-hidden', 'true'); // the game says the result in words of its own
  const letters = [...text].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  el.innerHTML = `<canvas></canvas><div class="fin-word" style="--n:${text.length}">${letters}</div>
    ${amount || (kind === 'tie' && stake) ? `<div class="fin-sum">${part ? `of your ${money(stake)}` : kind === 'tie' ? 'Stake returned' : (kind === 'lost' ? '−' : '') + money(amount)}</div>` : ''}`;
  $('.device').appendChild(el);
  let raf = 0;
  const end = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    document.removeEventListener('pointerdown', end, true);
    el.remove();
    if (now?.end === end) now = null;
  };
  const timer = setTimeout(end, LENGTH[kind]);
  now = { end };
  document.addEventListener('pointerdown', end, true);
  if (reduceMotion) return;

  const sum = amount ? $('.fin-sum', el) : null,
    coins = coinsFor(kind, $('canvas', el), pounds),
    from = performance.now();
  const frame = t => {
    const s = Math.max(0, (t - from) / 1000);
    if (sum) {
      const p = Math.min(1, Math.max(0, (s - 0.45) / 0.8));
      sum.textContent = (kind === 'lost' ? '−' : '') + money(Math.round(amount * (1 - (1 - p) ** 3) * 100) / 100);
    }
    coins(s);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

/* Coins, thrown up from the middle for a win or dropping out of the bottom for a loss. Each is where it would be after
   `s` seconds, so a slow phone skips frames rather than running long. */
function coinsFor(kind, canvas, pounds) {
  const w = canvas.offsetWidth,
    h = canvas.offsetHeight,
    dpr = Math.min(2, devicePixelRatio || 1),
    g = canvas.getContext('2d'),
    won = kind === 'won',
    r = (a, b) => a + Math.random() * (b - a);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const all = Array.from({ length: won ? 64 : kind === 'lost' ? 9 : 0 }, () => ({
    x: won ? w / 2 + r(-30, 30) : w * r(0.2, 0.8),
    y: won ? h * 0.52 : h * r(0.5, 0.58),
    vx: won ? r(-0.75, 0.75) * w : r(-40, 40),
    vy: won ? -r(0.55, 1.35) * h : -r(20, 160),
    size: won ? r(7, 15) : r(9, 14),
    spin: r(5, 13) * (Math.random() < 0.5 ? -1 : 1),
    turn: r(0, 6),
    late: won ? 0.12 + (Math.random() < 0.35 ? r(0.25, 0.5) : r(0, 0.1)) : r(0.55, 0.85),
    colour: ['#b5d24f', '#8fb026', '#fdb927', '#ffe08a'][Math.floor(r(0, 4))],
  }));
  return s => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const c of all) {
      const t = s - c.late;
      if (t < 0) continue;
      const y = c.y + c.vy * t + h * 1.05 * t * t;
      if (y > h + 20) continue;
      g.save();
      g.translate(c.x + c.vx * t, y);
      g.rotate(c.turn + t * 1.5);
      g.scale(Math.cos(c.turn + c.spin * t) || 0.01, 1);
      g.globalAlpha = won ? 1 : 0.75;
      g.fillStyle = won ? c.colour : '#8d8d86';
      g.beginPath();
      g.arc(0, 0, c.size, 0, 7);
      g.fill();
      if (pounds) {
        g.fillStyle = 'rgba(0,0,0,.55)';
        g.font = `900 ${c.size * 1.2}px 'Zalando Sans Expanded', system-ui, sans-serif`;
        g.fillText('£', 0, 1);
      }
      g.restore();
    }
  };
}

/* ---- Endings already watched, on this device: a game that finished while you were away plays its ending once ---- */
const KEY = 'prpht-endings';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
};
const write = all => {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {} // private browsing: it plays again next time
};
/** The first time a kind of game is listed here, those already over count as watched.
    @param {string} kind @param {(string | number)[]} over */
export function watchedBefore(kind, over) {
  const all = read();
  if (!all[kind]) write({ ...all, [kind]: over });
}
/** True once for each ending. @param {string} kind @param {string | number} id */
export function firstWatch(kind, id) {
  const all = read(),
    had = all[kind] || [];
  if (had.includes(id)) return false;
  write({ ...all, [kind]: [...had, id].slice(-200) });
  return true;
}
