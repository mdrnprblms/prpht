/* Demo only: made-up fixtures in For You, their cards and price history. */
import { BRAND } from './brand.js';
import { money, shuffle, FLAT, STAKE } from './rules.js';
import { HOOKS } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $$, I, KICK, MINI, esc, frac, rnd, sportIcon } from './helpers.js';
import { PLACEMENTS, returnFigure } from './page-foryou.js';
import { renderAll } from './pages.js';
import { GAMES } from './games.js';
import { D } from './demo-groups.js';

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
    /** @type {[string, number, number][]} */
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

const L = D.ladder;

function driftOdds(o) {
  let n = 0;
  for (let i = 1; i < L.length; i++) if (Math.abs(L[i] - o) < Math.abs(L[n] - o)) n = i;
  return L[Math.min(L.length - 1, Math.max(0, n + rnd(-2, 3)))];
}

export const winChance = o => (o > 1 ? Math.min(0.92, Math.max(0.03, Math.pow(1 / o, 0.88))) : 0.92);

const liven = (f, extra = {}) => ({
  ...f,
  sels: f.sels.map(s => ({ ...s, odds: driftOdds(s.odds) })),
  target: rnd(0, f.sels.length),
  likes: rnd(12, 162),
  ...extra,
});

export function rebuildFeed() {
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

HOOKS.fixture = id => S.feed.find(f => f.id === id) || D.fixtures.find(f => f.id === id);

HOOKS.feedSlots = function () {
  if (S.sport === MINI) return Object.keys(GAMES).map(game => ({ game }));
  /** @type {FeedCard[]} */
  const out = S.feed.filter(f => f.sport === S.sport).map(fx => ({ fx }));
  if (S.sport === 'For You' && out.length)
    PLACEMENTS.forEach(([game, at], dealt) => out.splice(Math.min(at + dealt, out.length), 0, { game }));
  return out;
};

const PMC = [BRAND.accent, '#55828B', '#7D84B2', '#8FA6CB', '#D946EF'];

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

export function sheetOdds() {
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

HOOKS.fixtureCard = function (fx) {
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
          return `<button class="bet squish" data-act="bet" data-fx="${fx.id}" data-sn="${esc(s.name)}" data-o="${s.odds}" aria-pressed="${p}" aria-label="Bet ${FLAT} on ${esc(s.name)} at ${frac(s.odds)}"><span class="n">${p ? esc(s.name) : `${FLAT} bet ` + esc(s.name)}</span><span class="o">→ ${money(s.odds)}</span></button>`;
        })
        .join('')}</div>`
    : '';
  const hero = market
    ? ''
    : `<div class="hero" role="img" aria-label="${FLAT} bet returns ${money(sel.odds * STAKE)}"><div><svg class="stakecoin" viewBox="0 0 42 42" aria-hidden="true"><polygon points="21,0 31.5,2.8 39.2,10.5 42,21 39.2,31.5 31.5,39.2 21,42 10.5,39.2 2.8,31.5 0,21 2.8,10.5 10.5,2.8"/><circle cx="21" cy="21" r="15"/><text x="21" y="26">${FLAT}</text></svg><span>returns</span></div><b style="font-size:${Math.min(96, Math.floor(420 / returnFigure(sel.odds * STAKE).length))}px">${returnFigure(sel.odds * STAKE)}</b></div>`;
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
        ${market ? '' : `<button class="rl squish ${on ? 'on' : ''}" ${bet} aria-pressed="${on}">${on ? I.chkfill : I.pound}<span>${on ? 'Placed' : `${FLAT} bet`}</span></button>`}</div></div>
  </article>`;
};

HOOKS.drawCharts = function () {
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
};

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
    HOOKS.drawCharts();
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
