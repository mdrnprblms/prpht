/* What the app knows (`S`) and the sums made from it. */
import { pence, STAKE } from './rules.js';

/* ===== State (AppState.swift, plus the web demo's own social features) ===== */
export const S = {
  started: false, // the app is running, rather than the sign-in page
  pictureButton: false, // your own picture on the account button
  page: 0,
  sport: 'For You',
  sports: ['For You'], // what the menu on For You offers, besides Mini Games
  markets: [], // of those, the ones that are not sport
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
  balance: 0,
  history: [],
  convos: [],
  sweeps: [],
  parties: {},
  liked: new Set(),
  me: 'You',
  fault: '',
  expanded: null,
  day: null, // the day open in the fixtures calendar, as "2026-12-30"
  newBet: null,
  sheet: null,
  thread: null,
  share: null,
  theme: 'system',
};
export const newDraft = () => ({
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

export const isPlaced = (fx, name) => S.bets.some(b => b.id === `${fx}:${name}`);
export const hasAcca = () => S.bets.length > 1;
export const accaOdds = () => S.bets.reduce((a, b) => a * b.odds, 1);
/* One selection is a single, £1 unless changed. With two or more the accumulator takes the £1,
   and each single is only placed if it is given a stake. */
export const single = b => (hasAcca() ? (b.stake ?? 0) : b.stake || STAKE);
export const accaStake = () => (hasAcca() ? (S.accaStake ?? STAKE) : 0);
export const totalStake = () => pence(S.bets.reduce((a, b) => a + single(b), 0) + accaStake());
export const totalReturns = () => S.bets.reduce((a, b) => a + b.odds * single(b), 0) + accaOdds() * accaStake();
export const slipBarVisible = () => S.page === 1 && (S.bets.length > 0 || S.settled);
