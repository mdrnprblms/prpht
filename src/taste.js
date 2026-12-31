/* Beta only: puts the For You feed in order of what someone goes for. It is worked out on this phone, each time the app
   opens, from their own bets and likes. It only looks at what they picked: never the stake, or whether it won. */
import { API } from './api.js';
import { likes } from './likes.js';

/** @typedef {{ id: string, title: string | null, home: string, away: string, commence_time: string, sports: { title: string, sport: string } }} Row */
/** @typedef {Map<string, number>} Taste how much they go for each sport, league and team */

const DAY = 864e5,
  FADES = 30, // days for something to count half as much
  BET = 3,
  LIKE = 2,
  FRIEND = 4, // a friend's bet is worth about as much as their favourite league
  EVERY = 5; // one card in this many is something they have not gone for
const name = r => r.title || `${r.home} v ${r.away}`;
const at = iso => +new Date(iso);

/** @param {any[]} bets @param {any[]} liked @param {Row[]} rows the events they were on @returns {Taste} */
export function tasteOf(bets, liked, rows, now = Date.now()) {
  const taste = new Map();
  const byId = new Map(rows.map(r => [r.id, r])),
    byName = new Map(rows.map(r => [name(r) + at(r.commence_time), r]));
  const add = (key, n) => taste.set(key, (taste.get(key) || 0) + n);
  const count = (row, selection, weight, when) => {
    if (!row) return;
    const { sport, title: league } = row.sports;
    const n = weight * 0.5 ** (Math.max(0, now - when) / DAY / FADES);
    add(`s:${sport}`, n);
    add(`l:${league}`, n);
    if (selection !== 'Draw') add(`t:${sport}:${selection}`, n);
    // the other side a little, or both the same for a draw
    if (!row.title)
      for (const team of [row.home, row.away])
        if (team !== selection) add(`t:${sport}:${team}`, n * (selection === 'Draw' ? 0.5 : 0.25));
  };
  // the legs of an accumulator share one bet's worth between them
  for (const b of bets)
    for (const l of b.legs || [])
      count(byName.get(l.match + at(l.starts)), l.selection, BET / b.legs.length, at(b.created_at));
  for (const like of liked) {
    const legs = like.legs || [like];
    for (const l of legs) {
      const row = byId.get(l.event);
      count(row, l.selection, LIKE / legs.length, row && at(row.commence_time));
    }
  }
  return taste;
}

/** The side of a match they go for, if either.
    @param {{ sport: string, picks: { name: string }[] }} f @param {Taste} taste */
export function theirSide(f, taste) {
  const much = p => taste.get(`t:${f.sport}:${p.name}`) || 0;
  const [first] = [...f.picks].sort((a, b) => much(b) - much(a));
  return first && much(first) ? first.name : undefined;
}

/** The feed in order: what they go for, friends' bets lifted, sooner before later, and something different now and then.
    With nothing to go on it is friends' bets, then what starts soonest.
    @template {{ sport: string, league: string, starts: string, picks: { name: string }[], who: string[] }} T
    @param {T[]} list @param {Taste} taste @returns {T[]} */
export function inOrder(list, taste, now = Date.now()) {
  const worth = key => Math.log1p(taste.get(key) || 0);
  const score = f =>
    4 * Math.max(0, ...f.picks.map(p => worth(`t:${f.sport}:${p.name}`))) +
    2 * worth(`l:${f.league}`) +
    worth(`s:${f.sport}`) +
    (f.who.length ? FRIEND : 0) -
    Math.min(3, (Math.max(0, at(f.starts) - now) / DAY) * 0.3);
  const soonest = [...list].sort((a, b) => at(a.starts) - at(b.starts));
  const scores = new Map(soonest.map(f => [f, score(f)]));
  const best = [...soonest].sort((a, b) => scores.get(b) - scores.get(a));
  if (!taste.size) return best;
  const different = soonest.filter(f => !taste.has(`l:${f.league}`) && !f.who.length);
  const out = new Set();
  while (out.size < list.length) {
    const from = out.size % EVERY === EVERY - 1 && different.some(f => !out.has(f)) ? different : best;
    out.add(from.find(f => !out.has(f)));
  }
  return [...out];
}

/** Looks up the events behind their latest bets and likes, for the sport and league of each. */
export async function readTaste(bets) {
  const liked = likes();
  const list = (all, most) =>
    [...new Set(all.filter(Boolean))]
      .slice(0, most)
      .map(v => `"${v}"`)
      .join();
  const starts = list(
      bets.flatMap(b => (b.legs || []).map(l => l.starts)),
      80,
    ),
    ids = list(
      liked.flatMap(l => (l.legs || [l]).map(x => x.event)),
      80,
    );
  const ask = filter => API.get(`events?select=id,title,home,away,commence_time,sports(title,sport)&${filter}`);
  const [a, b] = await Promise.all([
    starts ? ask(`commence_time=in.(${encodeURIComponent(starts)})`) : [],
    ids ? ask(`id=in.(${encodeURIComponent(ids)})`) : [],
  ]);
  return tasteOf(bets, liked, [...a, ...b]);
}
