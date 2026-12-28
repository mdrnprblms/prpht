/* Faces, balances and other shared pieces, then the For You page. */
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
    <div class="meta"><span class="badge" style="color:var(--brand-text);background:var(--accent-soft)">${GI[game]}Mini Game</span>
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
    <img class="logo" src="../logo.svg" alt="${BRAND.name}">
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
