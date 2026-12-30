/* Beta only: the fixtures open for betting, asked for once and shared by the Bet slip board and the fixtures page. */
import { API } from './api.js';

export const Fixtures = (() => {
  let asked = null;
  const ask = () =>
    API.get(
      'events?select=id,title,home,away,commence_time,sports(title,sport),prices(selection,price)' +
        `&winner=is.null&voided=is.false&commence_time=gt.${new Date().toISOString()}&order=commence_time`,
    ).then(rows =>
      rows
        .filter(r => r.prices.length)
        .map(r => ({
          id: r.id,
          match: r.title || `${r.home} v ${r.away}`,
          outright: !!r.title,
          home: r.home,
          away: r.away,
          league: r.sports.title,
          sport: r.sports.sport,
          starts: r.commence_time,
          prices: r.prices.map(p => ({ name: p.selection, odds: Number(p.price) })).sort((a, b) => a.odds - b.odds),
        })),
    );
  /* Asking again while the first request is still out gets the same answer. */
  const load = () =>
    (asked ||= ask().finally(() => {
      asked = null;
    }));
  return { load };
})();
