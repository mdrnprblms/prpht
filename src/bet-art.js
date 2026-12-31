/* Beta only: bets as pictures, for a profile. A bubble sits on a photo, and a tap changes its design. Both the editor and
   the finished post draw it here, so it looks the same in each, and a post always shows how its bets stand now. */
import { pounds } from './rules.js';
import { frac } from './helpers.js';

/** A bet as the database gives it.
    @typedef {{ event: string, selection: string, price: number, match: string, league?: string, starts: string, won: boolean | null }} Leg
    @typedef {{ id: number, stake: number, status: string, payout: number | null, at: string, legs: Leg[] }} PlacedBet
    @typedef {{ x: number, y: number, k: number, r: number, style: number }} Look */

export const PIC = { w: 1080, h: 1920 };
const GOOD = '#1f8f3a',
  BAD = '#d92d3a';
const font = (weight, px) => `${weight} ${px}px 'Zalando Sans Expanded', system-ui, sans-serif`;
export const artFonts = () =>
  Promise.all([600, 900].map(w => document.fonts?.load(font(w, 40)).catch(() => {}))).then(() => {});

export const betOdds = b => frac(b.legs.reduce((all, l) => all * Number(l.price), 1));
const returns = b => Math.round(b.stake * b.legs.reduce((all, l) => all * Number(l.price), 1));
export const legName = l => (l.selection === 'Draw' ? `Draw: ${l.match}` : l.selection);
/** What it is, in a line. */
export const betTitle = b => (b.legs.length > 1 ? `${b.legs.length}-fold` : legName(b.legs[0]));
/** How it stands. `money` is left out of anything that leaves the app. */
export function betResult(b, money = true) {
  if (b.status === 'won') return money ? `Won ${pounds(b.payout)}` : 'Won';
  if (b.status === 'lost') return money ? `Lost ${pounds(b.stake)}` : 'Lost';
  if (b.status === 'void') return 'Refunded';
  return money ? `${pounds(b.stake)} returns ${pounds(returns(b))}` : 'Open';
}
/** In words, for screen readers. */
export const betSaid = b =>
  `${b.legs.map(l => `${legName(l)}, ${l.match}`).join('; ')}. ${betOdds(b)}. ${betResult(b)}.`;

/* ---- The designs ---- */
/** @typedef {{ name: string, ink: string, quiet: string, good: string, bad: string, wide: number, align?: 'center',
      back: (g: CanvasRenderingContext2D, w: number, h: number) => void, big?: boolean, outline?: boolean }} Design */
const box = (g, w, h, radius) => {
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, radius);
};
/** @type {Design[]} */
export const DESIGNS = [
  {
    name: 'White',
    ink: '#111111',
    quiet: '#5c5c5c',
    good: GOOD,
    bad: BAD,
    wide: 660,
    back(g, w, h) {
      g.fillStyle = '#ffffff';
      box(g, w, h, 44);
      g.fill();
    },
  },
  {
    name: 'Green',
    ink: '#111111',
    quiet: '#2b3313',
    good: '#111111',
    bad: '#111111',
    wide: 660,
    back(g, w, h) {
      const fill = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      fill.addColorStop(0, '#d5dfa4');
      fill.addColorStop(1, '#93a944');
      g.fillStyle = fill;
      box(g, w, h, 44);
      g.fill();
    },
  },
  {
    name: 'Black',
    ink: '#ffffff',
    quiet: '#b9b9b9',
    good: '#b5d24f',
    bad: '#ff7a80',
    wide: 660,
    back(g, w, h) {
      g.fillStyle = 'rgba(12,12,12,.86)';
      box(g, w, h, 44);
      g.fill();
    },
  },
  {
    name: 'Ticket',
    ink: '#1b1b1b',
    quiet: '#6a6250',
    good: GOOD,
    bad: BAD,
    wide: 660,
    back(g, w, h) {
      // torn along the top and bottom
      const teeth = 22,
        step = w / teeth;
      g.fillStyle = '#fbf5e3';
      g.beginPath();
      g.moveTo(-w / 2, -h / 2);
      for (let i = 0; i < teeth; i++) {
        g.lineTo(-w / 2 + (i + 0.5) * step, -h / 2 - 16);
        g.lineTo(-w / 2 + (i + 1) * step, -h / 2);
      }
      for (let i = 0; i < teeth; i++) {
        g.lineTo(w / 2 - i * step, h / 2);
        g.lineTo(w / 2 - (i + 0.5) * step, h / 2 + 16);
      }
      g.lineTo(-w / 2, h / 2);
      g.fill();
    },
  },
  {
    name: 'Big result',
    ink: '#ffffff',
    quiet: '#ffffff',
    good: '#c8e36a',
    bad: '#ff7a80',
    wide: 860,
    align: 'center',
    big: true,
    outline: true,
    back() {},
  },
  {
    name: 'Words only',
    ink: '#ffffff',
    quiet: '#ffffff',
    good: '#c8e36a',
    bad: '#ff7a80',
    wide: 760,
    align: 'center',
    outline: true,
    back() {},
  },
];

/* Text cut into at most `most` rows, smaller if it must be, and with an ending of … if even that is not enough. */
function wrap(g, text, weight, px, least, width, most) {
  for (; ; px -= 4) {
    g.font = font(weight, px);
    const rows = [''];
    for (const word of text.split(/\s+/)) {
      const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (!rows.at(-1) || g.measureText(next).width <= width) rows[rows.length - 1] = next;
      else rows.push(word);
    }
    const fits = rows.length <= most && rows.every(r => g.measureText(r).width <= width);
    if (fits || px - 4 < least) {
      const kept = rows.slice(0, most).map(r => clip(g, r, width));
      if (rows.length > most) kept[most - 1] = clip(g, `${kept[most - 1]}…`, width);
      return { rows: kept, px, weight };
    }
  }
}
function clip(g, text, width) {
  if (g.measureText(text).width <= width) return text;
  const letters = [...text.replace(/…$/, '')];
  while (letters.length > 1 && g.measureText(letters.join('') + '…').width > width) letters.pop();
  return letters.join('').trimEnd() + '…';
}

/** Draws one bubble, and says how big it is before its own size is applied.
    @param {CanvasRenderingContext2D} g @param {Look} look @param {PlacedBet} bet */
export function drawBubble(g, look, bet, money = true) {
  const d = DESIGNS[look.style % DESIGNS.length],
    pad = d.outline ? 10 : 40,
    room = d.wide - pad * 2,
    tint = bet.status === 'won' ? d.good : bet.status === 'lost' ? d.bad : d.ink;
  /** @type {{ text: string, right?: string, px: number, weight: number, colour: string, high: number, struck?: boolean }[]} */
  const rows = [];
  const add = (text, weight, px, colour, most = 1, least = px * 0.6) => {
    const fit = wrap(g, text, weight, px, least, room, most);
    for (const row of fit.rows) rows.push({ text: row, px: fit.px, weight, colour, high: fit.px * 1.22 });
  };
  g.save();
  g.translate(look.x, look.y);
  g.rotate(look.r);
  g.scale(look.k, look.k);
  const one = bet.legs[0],
    many = bet.legs.length > 1;
  if (d.big) {
    add(betTitle(bet), 600, 52, d.quiet, 2);
    add(betOdds(bet), 900, 190, d.ink);
    add(betResult(bet, money), 900, 76, tint);
  } else {
    if (many) {
      add(`${bet.legs.length}-fold`, 600, 34, d.quiet);
      const tall = bet.legs.length > 8 ? 34 : 42;
      for (const l of bet.legs) {
        const right = frac(Number(l.price));
        g.font = font(900, tall);
        const left = room - g.measureText(right).width - 24;
        // a long name is made smaller before it is cut short
        let px = tall;
        for (g.font = font(600, px); px > tall * 0.65 && g.measureText(legName(l)).width > left;)
          g.font = font(600, (px -= 2));
        rows.push({
          text: clip(g, legName(l), left),
          right,
          px,
          weight: 600,
          colour: l.won === true ? d.good : l.won === false ? d.bad : d.ink,
          high: tall * 1.4,
          struck: l.won === false,
        });
      }
    } else {
      if (one.selection !== 'Draw') add(one.match, 600, 34, d.quiet, 2);
      add(legName(one), 900, 60, d.ink, 2);
    }
    add(betOdds(bet), 900, 104, d.ink);
    add(betResult(bet, money), 900, 44, tint);
  }
  const high = rows.reduce((all, r) => all + r.high, 0) + pad * 2;
  if (!d.outline) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,.35)';
    g.shadowBlur = 36 * look.k;
    g.shadowOffsetY = 10 * look.k;
    d.back(g, d.wide, high);
    g.restore();
  }
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,.85)';
  const write = (text, x, y, px) => {
    if (d.outline) {
      g.lineWidth = px * 0.16;
      g.strokeText(text, x, y);
    }
    g.fillText(text, x, y);
  };
  let y = -high / 2 + pad;
  for (const r of rows) {
    const mid = y + r.high / 2,
      split = r.right !== undefined;
    g.font = font(r.weight, r.px);
    g.fillStyle = r.colour;
    g.textAlign = d.align && !split ? 'center' : 'left';
    const x = d.align && !split ? 0 : -room / 2;
    write(r.text, x, mid, r.px);
    if (split) {
      if (r.struck) g.fillRect(x, mid - 2, g.measureText(r.text).width, 4);
      g.font = font(900, r.px);
      g.textAlign = 'right';
      write(r.right, room / 2, mid, r.px);
    }
    y += r.high;
  }
  g.restore();
  return { w: d.wide, h: high };
}
