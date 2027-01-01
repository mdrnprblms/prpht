/* Pure rules ported from the iOS app: no DOM, so they can be checked in Node.
   MockRGSService.swift, FarkleRules.swift, Sportsbook.swift, KickoffParser, FriendsDemo.swift */

import { BRAND } from './brand.js';

export const money = n => '£' + n.toFixed(2);
export const pence = n => Math.round(n * 100) / 100;
export const pounds = p => money(p / 100); // the server counts in pence
/* The flat stake, from brand.js: in pounds, and as it is written on buttons. */
export const STAKE = BRAND.stake / 100;
export const FLAT = STAKE % 1 ? money(STAKE) : '£' + STAKE;
export const shuffle = list => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ===== Mock game server (MockRGSService.swift) ===== */
const sha256 = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const toHex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
export const randomHex = n => toHex(crypto.getRandomValues(new Uint8Array(n)));
const word64 = (d, at) => {
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(d[at + i]);
  return v;
};

function seededRNG(seed) {
  let counter = 0,
    spare = [];
  return async n => {
    const N = BigInt(n),
      limit = (1n << 64n) - ((1n << 64n) % N);
    for (;;) {
      if (!spare.length) {
        const d = await sha256(`${seed}:${counter++}`);
        spare = [0, 8, 16, 24].map(i => word64(d, i));
      }
      const w = spare.pop();
      if (w < limit) return Number(w % N);
    }
  };
}

export const crashPointFrom = roll =>
  Math.min(10, Math.max(1, Math.floor((0.96 / Math.max(1 - roll, Number.MIN_VALUE)) * 100) / 100));

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const freshDeck = () => SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })));

export const RGS = {
  nonce: 0,
  clientSeed: 'prpht-demo',
  latency: [150, 300],
  async round() {
    const serverSeed = randomHex(32),
      nonce = ++this.nonce;
    const roundID = randomHex(16),
      seedHash = toHex(await sha256(serverSeed));
    const roll = Number(word64(await sha256(`${serverSeed}:${this.clientSeed}:${nonce}`), 0) >> 11n) / 2 ** 53;
    const [lo, hi] = this.latency;
    await new Promise(r => setTimeout(r, lo + Math.random() * (hi - lo)));
    return {
      serverSeed,
      nonce,
      roll,
      commitment: { round: roundID.slice(-8).toUpperCase(), seed: seedHash.slice(0, 10) },
    };
  },
  async flip() {
    const r = await this.round();
    return { ...r, landed: r.roll < 0.5 ? 'heads' : 'tails' };
  },
  async crash() {
    const r = await this.round();
    return { ...r, crashPoint: crashPointFrom(r.roll) };
  },
  async roulette() {
    const r = await this.round();
    return { ...r, pocket: Math.min(36, Math.floor(r.roll * 37)) };
  },
  async blackjack() {
    const r = await this.round(),
      below = seededRNG(`${r.serverSeed}:${this.clientSeed}:${r.nonce}`),
      shoe = freshDeck();
    for (let i = shoe.length - 1; i > 0; i--) {
      const j = await below(i + 1);
      [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
    }
    return { ...r, shoe };
  },
  async farkle() {
    const r = await this.round(),
      below = seededRNG(`${r.serverSeed}:${this.clientSeed}:${r.nonce}:farkle`),
      stream = [];
    for (let i = 0; i < 240; i++) stream.push(1 + (await below(6)));
    return { ...r, stream };
  },
};

/* ===== Roulette ===== */
export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
  28, 12, 35, 3, 26,
];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const pocketColour = p => (p === 0 ? 'green' : REDS.has(p) ? 'red' : 'black');
/* Where the wheel and the ball stop: three turns of the wheel, six of the ball the other way, ending on the pocket. */
export const wheelSpin = (rot, ball, pocket) => {
  const wheel = rot + 3 * 360,
    start = ball - 6 * 360;
  let turn = (wheel + (WHEEL.indexOf(pocket) * 360) / 37 - start) % 360;
  if (turn > 0) turn -= 360;
  return { rot: wheel, ball: start + turn };
};
export const ROULETTE_BETS = {
  red: { label: 'Red', mult: 2, covers: 18, wins: p => pocketColour(p) === 'red' },
  black: { label: 'Black', mult: 2, covers: 18, wins: p => pocketColour(p) === 'black' },
  zero: { label: 'Zero', mult: 36, covers: 1, wins: p => p === 0 },
  low: { label: '1-12', mult: 3, covers: 12, wins: p => p >= 1 && p <= 12 },
  middle: { label: '13-24', mult: 3, covers: 12, wins: p => p >= 13 && p <= 24 },
  high: { label: '25-36', mult: 3, covers: 12, wins: p => p >= 25 && p <= 36 },
};

/* ===== Blackjack hand arithmetic ===== */
const highValue = c => (c.rank === 1 ? 11 : Math.min(c.rank, 10));
export function handScore(cards, low = new Set()) {
  let total = 0,
    high = 0;
  cards.forEach((c, i) => {
    if (c.rank !== 1) total += highValue(c);
    else if (low.has(i)) total += 1;
    else {
      total += 11;
      high++;
    }
  });
  while (total > 21 && high > 0) {
    total -= 10;
    high--;
  }
  return { total, soft: high > 0 };
}
export function aceValues(cards, low = new Set()) {
  const values = {},
    high = [];
  let total = 0;
  cards.forEach((c, i) => {
    if (c.rank !== 1) total += highValue(c);
    else if (low.has(i)) {
      values[i] = 1;
      total += 1;
    } else {
      values[i] = 11;
      total += 11;
      high.push(i);
    }
  });
  while (total > 21 && high.length) {
    values[high.pop()] = 1;
    total -= 10;
  }
  return values;
}
export const isNaturalHand = cards => cards.length === 2 && handScore(cards).total === 21;

/* ===== Farkle scoring (FarkleRules.swift) ===== */
const tally = dice => {
  const c = [0, 0, 0, 0, 0, 0];
  dice.forEach(d => {
    if (d >= 1 && d <= 6) c[d - 1]++;
  });
  return c;
};
/* Kingdom Come: Deliverance's scoring. Singles and sets; no three pairs or two triplets. */
function farkleSets(counts) {
  let total = 0;
  for (let face = 1; face <= 6; face++) {
    const k = counts[face - 1];
    if (!k) continue;
    if (k >= 3) total += (face === 1 ? 1000 : face * 100) * (1 << (k - 3));
    else if (face === 1) total += 100 * k;
    else if (face === 5) total += 50 * k;
    else return null;
  }
  return total;
}
export function farkleScore(dice) {
  if (!dice.length || !dice.every(d => d >= 1 && d <= 6)) return null;
  const counts = tally(dice);
  if (dice.length === 6 && counts.every(n => n === 1)) return 1500;
  // a run of five, 1 to 5 or 2 to 6, with whatever is left over scoring by itself
  for (const [from, points] of [
    [0, 500],
    [1, 750],
  ]) {
    if (!counts.slice(from, from + 5).every(Boolean)) continue;
    const rest = farkleSets(counts.map((n, i) => (i >= from && i < from + 5 ? n - 1 : n)));
    if (rest != null) return points + rest;
  }
  return farkleSets(counts);
}
export function farkleHasScoring(dice) {
  const counts = tally(dice);
  return counts[0] > 0 || counts[4] > 0 || counts.some(n => n >= 3);
}
/* Highest-scoring legal selection; ties go to fewer dice. */
export function farkleBestKeep(dice) {
  let indices = [],
    score = 0;
  for (let mask = 1; mask < 1 << dice.length; mask++) {
    const pick = [];
    for (let i = 0; i < dice.length; i++) if ((mask >> i) & 1) pick.push(i);
    const s = farkleScore(pick.map(i => dice[i]));
    if (s == null) continue;
    if (s > score || (s === score && pick.length < indices.length)) {
      score = s;
      indices = pick;
    }
  }
  return { indices, score };
}
export const farkleMultiplier = points => Math.min(10, Math.floor(points / 6) / 100);
/* The friend's turn: take the best set each throw, bank once past `bankAt`. */
export function farkleTurn(stream, bankAt = 350) {
  let drawn = 0,
    remaining = 6,
    total = 0;
  for (let t = 0; t < 40; t++) {
    const throwing = Array.from({ length: remaining }, () => stream[drawn++ % stream.length]);
    const best = farkleBestKeep(throwing);
    if (!best.score) return 0;
    total += best.score;
    remaining -= best.indices.length;
    if (!remaining) remaining = 6;
    if (total >= bankAt) return total;
  }
  return total;
}

/* ===== Kickoffs (KickoffParser): named dates are re-anchored to start the day after tomorrow ===== */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function splitKickoff(s) {
  const m = /^(\d{1,2}):(\d{2}) - (.+)$/.exec(s || '');
  return m ? { h: +m[1], m: +m[2], rest: m[3] } : null;
}
function namedDay(rest) {
  const m = /^\w{3} (\d{1,2}) (\w{3})$/.exec(rest.trim()),
    month = m ? MONTHS.indexOf(m[2]) : -1;
  return month < 0 ? null : Date.UTC(2001, month, +m[1]);
}
export function kickoffParser(times, now = () => new Date()) {
  const named = times
    .map(t => splitKickoff(t))
    .filter(p => p && !/today|tonight|tomorrow/i.test(p.rest))
    .map(p => namedDay(p.rest))
    .filter(d => d != null);
  const earliest = Math.min(...named);
  const date = s => {
    const p = splitKickoff(s);
    if (!p) return null;
    let add;
    if (/today|tonight/i.test(p.rest)) add = 0;
    else if (/tomorrow/i.test(p.rest)) add = 1;
    else {
      const d = namedDay(p.rest);
      if (d == null) return null;
      add = 2 + Math.round((d - earliest) / 864e5);
    }
    const t = now();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() + add, p.h, p.m);
  };
  const dayDiff = d => {
    const t = now();
    return Math.round(
      (+new Date(d.getFullYear(), d.getMonth(), d.getDate()) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) /
        864e5,
    );
  };
  const stamp = d =>
    d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const label = s => {
    const d = date(s);
    if (!d) return s;
    const clock = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
      diff = dayDiff(d);
    if (diff === 0) return `${clock} - ${/tonight/i.test(s) ? 'Tonight' : 'Today'}`;
    if (diff === 1) return `${clock} - Tomorrow`;
    return `${clock} - ${stamp(d)}`;
  };
  return { date, label, stamp, dayDiff, sortKey: s => date(s)?.getTime() ?? Number.MAX_VALUE };
}
