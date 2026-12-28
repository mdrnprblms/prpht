/* Pure rules ported from the iOS app: no DOM, so they can be checked in Node.
   MockRGSService.swift, FarkleRules.swift, Sportsbook.swift, KickoffParser, FriendsDemo.swift */

const money = n => '£' + n.toFixed(2);
const pence = n => Math.round(n * 100) / 100;
const pounds = p => money(p / 100); // the server counts in pence
const shuffle = list => {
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
const randomHex = n => toHex(crypto.getRandomValues(new Uint8Array(n)));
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

const crashPointFrom = roll =>
  Math.min(10, Math.max(1, Math.floor((0.96 / Math.max(1 - roll, Number.MIN_VALUE)) * 100) / 100));

const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
const freshDeck = () => SUITS.flatMap(suit => Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })));

const RGS = {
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
const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
  28, 12, 35, 3, 26,
];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const pocketColour = p => (p === 0 ? 'green' : REDS.has(p) ? 'red' : 'black');
/* Where the wheel and the ball stop: three turns of the wheel, six of the ball the other way, ending on the pocket. */
const wheelSpin = (rot, ball, pocket) => {
  const wheel = rot + 3 * 360,
    start = ball - 6 * 360;
  let turn = (wheel + (WHEEL.indexOf(pocket) * 360) / 37 - start) % 360;
  if (turn > 0) turn -= 360;
  return { rot: wheel, ball: start + turn };
};
const ROULETTE_BETS = {
  red: { label: 'Red', mult: 2, covers: 18, wins: p => pocketColour(p) === 'red' },
  black: { label: 'Black', mult: 2, covers: 18, wins: p => pocketColour(p) === 'black' },
  zero: { label: 'Zero', mult: 36, covers: 1, wins: p => p === 0 },
  low: { label: '1-12', mult: 3, covers: 12, wins: p => p >= 1 && p <= 12 },
  middle: { label: '13-24', mult: 3, covers: 12, wins: p => p >= 13 && p <= 24 },
  high: { label: '25-36', mult: 3, covers: 12, wins: p => p >= 25 && p <= 36 },
};

/* ===== Blackjack hand arithmetic ===== */
const highValue = c => (c.rank === 1 ? 11 : Math.min(c.rank, 10));
function handScore(cards, low = new Set()) {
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
function aceValues(cards, low = new Set()) {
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
const isNaturalHand = cards => cards.length === 2 && handScore(cards).total === 21;

/* ===== Farkle scoring (FarkleRules.swift) ===== */
const tally = dice => {
  const c = [0, 0, 0, 0, 0, 0];
  dice.forEach(d => {
    if (d >= 1 && d <= 6) c[d - 1]++;
  });
  return c;
};
const shape = counts =>
  counts
    .filter(n => n > 0)
    .sort()
    .join('');
function farkleScore(dice) {
  if (!dice.length || !dice.every(d => d >= 1 && d <= 6)) return null;
  const counts = tally(dice);
  if (dice.length === 6) {
    const s = shape(counts);
    if (s === '111111' || s === '222') return 1500;
    if (s === '33') return 2500;
  }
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
function farkleHasScoring(dice) {
  const counts = tally(dice);
  return counts[0] > 0 || counts[4] > 0 || counts.some(n => n >= 3) || (dice.length === 6 && shape(counts) === '222');
}
/* Highest-scoring legal selection; ties go to fewer dice. */
function farkleBestKeep(dice) {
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
const farkleMultiplier = points => Math.min(10, Math.floor(points / 6) / 100);
/* The friend's turn: take the best set each throw, bank once past `bankAt`. */
function farkleTurn(stream, bankAt = 350) {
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

/* ===== Sportsbook board (Sportsbook.swift) ===== */
function seeded(key) {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(key)) {
    h ^= BigInt(b);
    h = BigInt.asUintN(64, h * 0x100000001b3n);
  }
  return Number(h >> 11n) / 2 ** 53;
}
const jitter = (key, lo, hi) => lo + seeded(key) * (hi - lo);
function nearestLadderOdds(ladder, target) {
  let best = ladder[0];
  for (const o of ladder) if (Math.abs(o - target) < Math.abs(best - target)) best = o;
  return best;
}
const fmtLine = v => (v === Math.round(v) ? String(Math.round(v)) : v.toFixed(1));

function derivedMarkets(fx, ladder) {
  const price = (p, margin = 1.06) => nearestLadderOdds(ladder, 1 / Math.min(0.96, Math.max(0.012, p * margin)));
  const market = (name, items) => ({
    name,
    picks: items.map(([label, odds, line]) => ({ label, sel: { name: `${label} (${name})`, odds, line } })),
  });
  const prob = o => 1 / o,
    sels = fx.sels,
    m = fx.match;

  if (fx.sport === 'Football') {
    if (sels.length !== 3) return [];
    const h = sels[0].name,
      a = sels[2].name,
      ph = prob(sels[0].odds),
      pd = prob(sels[1].odds),
      pa = prob(sels[2].odds),
      share = ph / (ph + pa);
    const btts = jitter(fx.id + 'btts', 0.48, 0.63),
      over = jitter(fx.id + 'ou25', 0.46, 0.63),
      htDraw = jitter(fx.id + 'ht', 0.38, 0.46);
    const scores = [
      ['1-0', 0.11, 1],
      ['2-0', 0.08, 1],
      ['2-1', 0.09, 1],
      ['1-1', 0.12, 0.5],
      ['0-0', 0.07, 0.5],
      ['0-1', 0.09, 0],
      ['1-2', 0.07, 0],
      ['0-2', 0.05, 0],
    ];
    return [
      market('Double Chance', [
        [`${h} or Draw`, price(ph + pd), `${h} to win or draw against ${a}`],
        [`${h} or ${a}`, price(ph + pa), `${h} or ${a} to win — the draw loses`],
        [`Draw or ${a}`, price(pd + pa), `${a} to win or draw against ${h}`],
      ]),
      market('Both Teams to Score', [
        ['Yes', price(btts), `Both teams to score in ${m}`],
        ['No', price(1 - btts), `At least one team to be kept out in ${m}`],
      ]),
      market('Total Goals', [
        ['Over 2.5', price(over), `Three or more goals in ${m}`],
        ['Under 2.5', price(1 - over), `Two goals or fewer in ${m}`],
      ]),
      market('Draw No Bet', [
        [h, price(share), `${h} to beat ${a} — stake back on the draw`],
        [a, price(1 - share), `${a} to beat ${h} — stake back on the draw`],
      ]),
      market('Half-Time Result', [
        [h, price((1 - htDraw) * share), `${h} to lead at half time`],
        ['Draw', price(htDraw), `${m} level at half time`],
        [a, price((1 - htDraw) * (1 - share)), `${a} to lead at half time`],
      ]),
      market(
        'Correct Score',
        scores.map(([label, base, lean]) => {
          const skew = lean === 0.5 ? 1 : lean === 1 ? share * 2 : (1 - share) * 2;
          return [label, price(base * skew, 1.18), `${m} to finish ${label}`];
        }),
      ),
    ];
  }

  if (fx.sport === 'Racing') {
    if (sels.length < 3) return [];
    const out = [
      market(
        'Top 3 Finish',
        sels.map(s => [
          s.name,
          price(Math.min(0.88, prob(s.odds) * 2.45), 1.04),
          `${s.name} to finish in the first three in the ${m}`,
        ]),
      ),
    ];
    const fav = sels.reduce((a, b) => (b.odds < a.odds ? b : a));
    const rest = sels.filter(s => s.name !== fav.name),
      total = rest.reduce((t, s) => t + prob(s.odds), 0);
    if (total > 0 && rest.length >= 2)
      out.push(
        market(
          `Without ${fav.name}`,
          rest.map(s => [
            s.name,
            price(prob(s.odds) / total),
            `${s.name} to beat the field bar ${fav.name} in the ${m}`,
          ]),
        ),
      );
    const narrow = jitter(fx.id + 'dist', 0.3, 0.4),
      mid = jitter(fx.id + 'dist2', 0.3, 0.38);
    out.push(
      market('Winning Distance', [
        ['Under 1L', price(narrow), `The ${m} to be won by under a length`],
        ['1L – 3L', price(mid), `The ${m} to be won by one to three lengths`],
        ['Over 3L', price(Math.max(0.08, 1 - narrow - mid)), `The ${m} to be won by more than three lengths`],
      ]),
    );
    return out;
  }

  if (fx.sport === 'Tennis') {
    if (sels.length !== 2) return [];
    const a = sels[0].name,
      b = sels[1].name,
      share = prob(sels[0].odds) / (prob(sels[0].odds) + prob(sels[1].odds));
    const straight = jitter(fx.id + 'sets', 0.58, 0.66),
      games = jitter(fx.id + 'games', 0.47, 0.58);
    return [
      market('Set Betting', [
        [`${a} 2-0`, price(share * straight), `${a} to beat ${b} in straight sets`],
        [`${a} 2-1`, price(share * (1 - straight)), `${a} to beat ${b} in three sets`],
        [`${b} 2-1`, price((1 - share) * (1 - straight)), `${b} to beat ${a} in three sets`],
        [`${b} 2-0`, price((1 - share) * straight), `${b} to beat ${a} in straight sets`],
      ]),
      market('Total Games', [
        ['Over 22.5', price(games), `23 or more games in ${m}`],
        ['Under 22.5', price(1 - games), `22 games or fewer in ${m}`],
      ]),
      market('First Set Winner', [
        [a, price(0.5 + (share - 0.5) * 0.75), `${a} to take the first set against ${b}`],
        [b, price(0.5 - (share - 0.5) * 0.75), `${b} to take the first set against ${a}`],
      ]),
    ];
  }

  if (fx.sport === 'Basketball') {
    if (sels.length !== 2) return [];
    const a = sels[0].name,
      b = sels[1].name,
      share = prob(sels[0].odds) / (prob(sels[0].odds) + prob(sels[1].odds));
    const spread = fmtLine(Math.round(Math.abs(share - 0.5) * 44) + 0.5),
      fav = share >= 0.5;
    const total = fmtLine(210 + Math.round(seeded(fx.id + 'pts') * 22) + 0.5);
    const over = jitter(fx.id + 'tot', 0.48, 0.54),
      cover = jitter(fx.id + 'hcp', 0.49, 0.53);
    return [
      market('Handicap', [
        [
          `${a} ${fav ? '-' : '+'}${spread}`,
          price(cover),
          `${a} to cover a ${fav ? '-' : '+'}${spread} handicap against ${b}`,
        ],
        [
          `${b} ${fav ? '+' : '-'}${spread}`,
          price(1 - cover),
          `${b} to cover a ${fav ? '+' : '-'}${spread} handicap against ${a}`,
        ],
      ]),
      market('Total Points', [
        [`Over ${total}`, price(over), `More than ${total} points in ${m}`],
        [`Under ${total}`, price(1 - over), `Fewer than ${total} points in ${m}`],
      ]),
      market('Race to 20 Points', [
        [a, price(0.5 + (share - 0.5) * 0.8), `${a} to reach 20 points first against ${b}`],
        [b, price(0.5 - (share - 0.5) * 0.8), `${b} to reach 20 points first against ${a}`],
      ]),
    ];
  }

  if (fx.sport === 'Cricket') {
    const first = sels[0],
      last = sels[sels.length - 1];
    if (!first || first.name === last.name) return [];
    const a = first.name,
      b = last.name,
      share = prob(first.odds) / (prob(first.odds) + prob(last.odds));
    const sixes = fmtLine(8 + Math.round(seeded(fx.id + 'six') * 10) + 0.5),
      more = jitter(fx.id + 'sixo', 0.47, 0.55);
    return [
      market('Toss Winner', [
        [a, price(0.5), `${a} to win the toss against ${b}`],
        [b, price(0.5), `${b} to win the toss against ${a}`],
      ]),
      market('Total Match Sixes', [
        [`Over ${sixes}`, price(more), `More than ${sixes} sixes in ${m}`],
        [`Under ${sixes}`, price(1 - more), `Fewer than ${sixes} sixes in ${m}`],
      ]),
      market('Highest Opening Partnership', [
        [a, price(0.5 + (share - 0.5) * 0.7), `${a} to post the higher opening stand against ${b}`],
        [b, price(0.5 - (share - 0.5) * 0.7), `${b} to post the higher opening stand against ${a}`],
      ]),
    ];
  }
  return [];
}

/* Sport -> league -> events. `order` is the fixture ids as the data declares them. */
function sportsbookGroups(feed, D) {
  const sports = D.sportsList.filter(s => s !== 'For You' && !D.marketSports.includes(s));
  const order = D.fixtures.map(f => f.id);
  const specials = {};
  feed.filter(f => f.sport === 'For You').forEach(f => (specials[f.match] = specials[f.match] || []).push(f));
  const events = feed
    .filter(f => sports.includes(f.sport))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .map(fx => {
      const markets = [
        { name: fx.market, picks: fx.sels.map(s => ({ label: s.name, sel: s })) },
        ...derivedMarkets(fx, D.ladder),
      ];
      for (const s of specials[fx.match] || [])
        markets.push({ name: s.market, picks: s.sels.map(x => ({ label: x.name, sel: x })) });
      return { fixture: fx, markets };
    });
  return sports
    .map(sport => {
      const leagues = [];
      events
        .filter(e => e.fixture.sport === sport)
        .forEach(e => {
          let l = leagues.find(x => x.league === e.fixture.league);
          if (!l) leagues.push((l = { league: e.fixture.league, events: [] }));
          l.events.push(e);
        });
      return { sport, leagues, count: leagues.reduce((n, l) => n + l.events.length, 0) };
    })
    .filter(g => g.count);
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
function kickoffParser(times, now = () => new Date()) {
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
      (new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) /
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

/* ===== Extra friends' bets (FriendsDemo.swift) ===== */
const EXTRA_FRIEND_BETS = [
  [
    'Priya',
    '4m',
    'li1',
    'Marco',
    'Next Boy Dumped',
    4,
    'Marco to be the next boy dumped from the island',
    'he has done himself no favours',
  ],
  [
    'Aoife',
    '6m',
    'li2',
    'Cassie',
    'Next Girl Dumped',
    3,
    'Cassie to be the next girl dumped from the island',
    'she has not spoken in four episodes',
  ],
  [
    'Dee',
    '12m',
    'li1',
    'Reece',
    'Next Boy Dumped',
    3,
    'Reece to be the next boy dumped from the island',
    'the girls have turned',
  ],
  [
    'Dee',
    '7m',
    'r2',
    'Galopin Des Champs',
    'Gold Cup',
    1.8,
    'Galopin Des Champs to win the Cheltenham Gold Cup',
    'banker of the day',
  ],
  [
    'Marcus',
    '13m',
    'r2',
    'Fastorslow',
    'Gold Cup',
    5,
    'Fastorslow to win the Cheltenham Gold Cup',
    'he has the ground for it',
  ],
  [
    'Simon',
    '18m',
    'r1',
    'Auguste Rodin',
    'King George VI Stakes',
    2.5,
    'Auguste Rodin to win the King George VI Stakes',
    'back on song at Ascot',
  ],
  [
    'Tom',
    '26m',
    'r1',
    'Luxembourg',
    'King George VI Stakes',
    6.5,
    'Luxembourg to win the King George VI Stakes',
    'each way and forget about it',
  ],
  [
    'Aoife',
    '34m',
    'r3',
    'City Of Troy',
    'Guineas Stakes',
    2.1,
    'City Of Troy to win the Guineas Stakes',
    'best horse in the race, simple',
  ],
  [
    'Priya',
    '41m',
    'r5',
    'Paddington',
    'Sussex Stakes',
    1.5,
    'Paddington to win the Sussex Stakes',
    'short but certain',
  ],
  [
    'Simon',
    '48m',
    'r5',
    'Inspiral',
    'Sussex Stakes',
    4.5,
    'Inspiral to win the Sussex Stakes',
    'taking on Paddington, sue me',
  ],
  [
    'Marcus',
    '55m',
    'r6',
    'King Of Steel',
    'Juddmonte International',
    5.5,
    'King Of Steel to win the Juddmonte International',
    'York is made for him',
  ],
  [
    'Dee',
    '1h',
    'f3',
    'Barcelona',
    'Barcelona v Real Madrid',
    2.5,
    'Barcelona to win El Clasico within 90 minutes',
    'at home in this form',
  ],
  [
    'Tom',
    '1h',
    'f3',
    'Real Madrid',
    'Barcelona v Real Madrid',
    2.9,
    'Real Madrid to win away at the Nou Camp',
    'they always find a way',
  ],
  [
    'Aoife',
    '2h',
    'f3',
    'Draw',
    'Barcelona v Real Madrid',
    3.3,
    'El Clasico to finish all square',
    '3-3 and everyone goes home happy',
  ],
  [
    'Simon',
    '2h',
    'f5',
    'Juventus',
    'Juventus v AC Milan',
    2.4,
    'Juventus to beat AC Milan within 90 minutes',
    '1-0 Juve, obviously',
  ],
  [
    'Priya',
    '2h',
    'f6',
    'Marseille',
    'PSG v Marseille',
    6.5,
    'Marseille to win away in Paris',
    'Le Classique is chaos, take the price',
  ],
  [
    'Marcus',
    '3h',
    't2',
    'Sinner',
    'Sinner v Medvedev',
    1.8,
    'Jannik Sinner to beat Daniil Medvedev at the US Open',
    'he does not miss any more',
  ],
  [
    'Dee',
    '3h',
    't2',
    'Medvedev',
    'Sinner v Medvedev',
    2,
    'Daniil Medvedev to beat Jannik Sinner at the US Open',
    'five hours, standing five metres behind the baseline',
  ],
  [
    'Aoife',
    '3h',
    't3',
    'Swiatek',
    'Swiatek v Sabalenka',
    1.4,
    'Iga Swiatek to beat Aryna Sabalenka at Roland Garros',
    'on clay this is not a bet, it is a fact',
  ],
  [
    'Tom',
    '4h',
    't4',
    'Gauff',
    'Gauff v Rybakina',
    2.1,
    'Coco Gauff to beat Elena Rybakina in Melbourne',
    'she has grown up quick',
  ],
  [
    'Simon',
    '4h',
    't6',
    'Pegula',
    'Jabeur v Pegula',
    1.6,
    'Jessica Pegula to beat Ons Jabeur at Indian Wells',
    'boring money is still money',
  ],
  [
    'Priya',
    '4h',
    'c1',
    'England',
    'England v Australia',
    2.8,
    'England to beat Australia in the Ashes test',
    'hope over experience, as always',
  ],
  [
    'Marcus',
    '5h',
    'c1',
    'Australia',
    'England v Australia',
    2.2,
    'Australia to beat England in the Ashes test',
    'sorry Priya',
  ],
  [
    'Dee',
    '5h',
    'c2',
    'India',
    'India v Pakistan',
    1.6,
    'India to beat Pakistan at the T20 World Cup',
    'the batting is ridiculous',
  ],
  [
    'Aoife',
    '6h',
    'c3',
    'Chennai',
    'Chennai v Mumbai',
    1.9,
    'Chennai Super Kings to beat the Mumbai Indians',
    'yellow army',
  ],
  [
    'Tom',
    '6h',
    'b1',
    'Warriors',
    'Lakers v Warriors',
    1.75,
    'The Warriors to beat the Lakers',
    'Curry from the car park',
  ],
  ['Simon', '7h', 'b2', 'Celtics', 'Celtics v Heat', 1.5, 'The Celtics to beat the Heat', 'too deep a squad'],
  ['Priya', '7h', 'b4', 'Nuggets', 'Nuggets v Suns', 1.85, 'The Nuggets to beat the Suns', 'Jokic does what he likes'],
  [
    'Marcus',
    '8h',
    'b3',
    'Real Madrid',
    'Real Madrid v Olympiacos',
    1.65,
    'Real Madrid to beat Olympiacos in the EuroLeague',
    'EuroLeague at 7pm is elite television',
  ],
  [
    'Dee',
    '9h',
    'c5',
    'Perth Scorchers',
    'Perth Scorchers v Sydney Sixers',
    1.75,
    'Perth Scorchers to beat the Sydney Sixers',
    'up at 3am for this, no regrets',
  ],
  [
    'Aoife',
    '10h',
    'li3',
    'Dumping & bombshell',
    'Tonight in the Villa',
    21,
    'Aidan to be dumped and a bombshell to walk in on the same episode',
    'they always do both at once',
  ],
].map(([who, ago, matchId, selection, match, odds, line, note]) => ({
  who,
  ago,
  matchId,
  selection,
  match,
  odds,
  line,
  note,
}));
const agoMinutes = s => parseInt(s, 10) * (s.endsWith('h') ? 60 : s.endsWith('d') ? 1440 : 1) || 0;

if (typeof module !== 'undefined')
  module.exports = {
    RGS,
    crashPointFrom,
    freshDeck,
    handScore,
    aceValues,
    isNaturalHand,
    farkleScore,
    farkleHasScoring,
    farkleBestKeep,
    farkleMultiplier,
    farkleTurn,
    derivedMarkets,
    sportsbookGroups,
    kickoffParser,
    WHEEL,
    ROULETTE_BETS,
    EXTRA_FRIEND_BETS,
  };
