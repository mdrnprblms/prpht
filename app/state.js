/* What the app knows (`S`) and the sums made from it. */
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
const totalStake = () => pence(S.bets.reduce((a, b) => a + single(b), 0) + accaStake());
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
