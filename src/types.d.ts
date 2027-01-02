/* What `npm run types` is told that the code itself does not say. The shapes of the app's own things are here too. */

/** Filled in by tools/build.mjs: the version of app/demo.js. */
declare const DEMO_VERSION: string;

/* Events and queries give plain elements. The code knows which kind it asked for, so what only some kinds have is allowed. */
interface EventTarget {
  closest?: any;
  matches?: any;
  dataset?: any;
  value?: any;
  files?: any;
  elements?: any;
  querySelector?: any;
  id?: any;
  open?: any;
}
interface Element {
  dataset?: any;
  value?: any;
  elements?: any;
  hidden?: any;
  disabled?: any;
  style?: any;
  reset?: any;
  focus?: any;
  onclick?: any;
  onsubmit?: any;
}
/** Cloudflare's check that a person is here, once human.js has loaded it. */
interface Window {
  turnstile?: any;
}
/** iPhone only: opened from the home screen. */
interface Navigator {
  standalone?: boolean;
}

/** One price on a fixture. `odds` are decimal. */
interface Pick {
  name: string;
  odds: number;
  [more: string]: any;
}
/** A selection on the bet slip. */
interface Bet {
  id: string; // "fixture:selection"
  matchId: string;
  selection: string;
  match: string;
  odds: number;
  stake: number | null; // pounds; null until changed
  outcome: { won: boolean; ret: number } | null;
}
/** A card in the For You feed: a fixture, a ready-made accumulator or a mini game. */
type FeedCard = { fx?: any; acca?: any; game?: string };
/** A place on the fixtures map. */
interface MapRow {
  id: string;
  match: string;
  info: any;
  bets: any[];
  members?: MapRow[]; // the fixtures gathered into one day, week or month
}
/** What a tap does: the button's data, the button, and the event. */
type Action = (data?: Record<string, any>, button?: any, event?: any) => any;

/** What the demo and the beta each supply. See hooks.js. */
interface Hooks {
  feedSlots: () => FeedCard[];
  fixtureCard: (fx: any) => string;
  accaCard: (acca: any) => string;
  drawCharts: () => void;
  fixture: (id: string) => any;
  runSimulation: () => any;
  clusters: () => MapRow[];
  mapExpanded: (rows: MapRow[]) => string;
  mapHint: () => string;
  renderFriends: () => void;
  renderThread: () => void;
  openThread: (id: string) => any;
  sendMessage: () => any;
  reloadThread: () => Promise<any>;
  photoMessage: (id: string) => void;
  makePost: (what: import('./editor.js').BetPost) => void;
  openAccount: () => void;
  shareBet: (bet: { matchId?: string; selection?: string; [more: string]: any }) => any; // one selection, or acca: a ready-made one
  newPost: (() => any) | null;
  sheetSweep: (id: any) => string;
  createGroupBet: () => boolean;
  matchHTML: () => string;
  pickerHTML: () => string;
  placeBet: (fixture: string, selection: Pick) => any;
  goPage: (page: number) => void;
  renderBar: () => void;
  renderForYou: () => void;
  gameCard: (game: string) => string;
  boardButton: (game: string) => string;
  mapNode: (point: any) => string;
  pageFixtures: () => string;
}

/** A tossed coin. See tavern-toss.js. */
interface Toss {
  p: number[];
  v: number[];
  r: number[];
  l: number[];
  up: boolean;
  hit: number;
  calm: number;
  done: boolean;
}

/** One thing the server is asked about again and again. See news.js. */
interface NewsPart {
  every: () => number;
  id?: () => any;
  take: (data: any) => any;
  after: (changed: boolean) => any;
  hash: string | null;
  had: any;
  at: number;
}
