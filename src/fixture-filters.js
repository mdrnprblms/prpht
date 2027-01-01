/* Beta only: narrowing the fixtures page (whose bets, which clubs, leagues and prices), following clubs,
   and gathering the fixtures by day, week or month. What is chosen is remembered on this phone. */
import { addActions } from './hooks.js';
import { I, KICK, esc, takeFile, squarePhoto } from './helpers.js';
import { fault } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { SHEETS, formSec, renderSheet } from './sheets.js';
import { Groups } from './server-groups.js';
import { dayKey, monthKey } from './calendar.js';
import { twist } from './group-map.js';

const STORE = 'prpht-fixture-filters';
export const FX = { following: false, who: [], clubs: [], leagues: [], odds: 0, group: '' };
try {
  Object.assign(FX, JSON.parse(localStorage.getItem(STORE) || '{}'));
} catch {}
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(FX));
  } catch {}
};

/* The least the longest price on a game must be, as the feed gives it (3 is 2/1). */
const PRICES = [
  [0, 'Any'],
  [3, '2/1 or longer'],
  [6, '5/1 or longer'],
  [11, '10/1 or longer'],
];
export const GROUPS = { '': 'Off', day: 'Day', week: 'Week', month: 'Month' };

export const filterCount = () =>
  (FX.following ? 1 : 0) + FX.who.length + FX.clubs.length + FX.leagues.length + (FX.odds ? 1 : 0);
const mine = f => Groups.follows.some(x => x.team === f.home || x.team === f.away);
export const passes = (f, bets) =>
  (!FX.following || mine(f)) &&
  (!FX.leagues.length || FX.leagues.includes(f.league)) &&
  (!FX.clubs.length || FX.clubs.includes(f.home) || FX.clubs.includes(f.away)) &&
  (!FX.odds || Object.values(f.prices).some(p => p >= FX.odds)) &&
  (!FX.who.length || bets.length > 0);

/* Rows in date order, gathered into one for each day, week or month. */
export function gather(rows, by) {
  const out = new Map();
  for (const r of rows) {
    const at = KICK.date(r.info.time);
    if (!at) continue;
    const monday = new Date(at.getFullYear(), at.getMonth(), at.getDate() - ((at.getDay() + 6) % 7));
    const key = by === 'day' ? dayKey(at) : by === 'week' ? dayKey(monday) : monthKey(at);
    if (!out.has(key)) {
      const short = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const label =
        by === 'day'
          ? `${at.toLocaleDateString('en-GB', { weekday: 'short' })} ${short(at)}`
          : by === 'week'
            ? `Week of ${short(monday)}`
            : at.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      out.set(key, {
        id: `g:${by}:${key}`,
        info: { time: r.info.time, league: '' },
        match: label,
        bets: [],
        members: [],
      });
    }
    const g = out.get(key);
    g.members.push(r);
    g.bets.push(...r.bets);
  }
  return [...out.values()];
}

export function useFixtureFilters() {
  let query = '';
  const followed = team => Groups.follows.find(f => f.team === team);
  const again = () => {
    save();
    Groups.refilter();
    renderSheet();
  };
  const toggle = (list, v) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
  const chip = (act, v, label, on) =>
    `<button class="fchip" data-act="fxf.${act}" data-v="${esc(v)}" aria-pressed="${on}">${esc(label)}</button>`;
  const tick = on => `<span class="tick ${on ? 'on' : ''}">${on ? I.chkfill : I.circle}</span>`;

  function clubRows() {
    const all = [
      ...new Set([
        ...Groups.follows.map(f => f.team),
        ...FX.clubs,
        ...Groups.fixtures.filter(f => f.sport === 'Football' && f.home && f.away).flatMap(f => [f.home, f.away]),
      ]),
    ];
    const first = t => (followed(t) ? 0 : FX.clubs.includes(t) ? 1 : 2);
    const found = all
      .filter(t => t.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => first(a) - first(b) || a.localeCompare(b));
    const shown = query.trim()
      ? found.slice(0, 20)
      : found.slice(0, Math.max(8, Groups.follows.length + FX.clubs.length));
    return (
      shown
        .map(team => {
          const mine = followed(team),
            pic = mine && Groups.picOf(mine),
            on = FX.clubs.includes(team);
          const face = mine
            ? `<label class="clubpic" aria-label="Choose a picture for ${esc(team)}">${pic ? `<img class="evpic" src="${esc(pic)}" alt="">` : `<span>${I.plus}</span>`}<input type="file" accept="image/*" data-clubphoto="${esc(team)}"></label>`
            : '';
          return `<div class="rw club" data-key="club-${esc(team)}">${face}<button class="grow" data-act="fxf.club" data-v="${esc(team)}" aria-pressed="${on}" aria-label="Show only ${esc(team)}">${tick(on)}<span>${esc(team)}</span></button><button class="fchip" data-act="fxf.follow" data-v="${esc(team)}" aria-pressed="${!!mine}">${mine ? 'Following' : 'Follow'}</button></div>`;
        })
        .join('') +
      (found.length > shown.length
        ? `<div class="rw ter t13">Search to find ${found.length - shown.length} more</div>`
        : '') +
      (found.length ? '' : '<div class="rw ter t13">No clubs with games listed match that</div>')
    );
  }
  SHEETS.fxfilter = {
    title: 'Filter fixtures',
    right: 'Done',
    label: 'Filter fixtures',
    body: () => {
      const leagues = [...new Set(Groups.fixtures.map(f => f.league))].sort();
      const friends = Groups.friends();
      return (
        (friends.length
          ? formSec(
              'Whose bets',
              friends
                .map(f => {
                  const on = FX.who.includes(f.name);
                  return `<button class="rw" data-act="fxf.who" data-v="${esc(f.name)}" aria-pressed="${on}">${avatar(f.name, 28)}<span class="grow">${esc(f.name)}</span>${tick(on)}</button>`;
                })
                .join(''),
              'Pick friends to see only the games they have bet on.',
            )
          : '') +
        formSec(
          '',
          `<button class="rw" data-act="fxf.following" aria-pressed="${FX.following}"><span class="grow">Only clubs I follow</span>${tick(FX.following)}</button>`,
        ) +
        formSec(
          'Clubs',
          `<div class="rw"><input type="search" data-clubsearch placeholder="Find a club" aria-label="Find a club" value="${esc(query)}" autocomplete="off"></div>${clubRows()}`,
          'Tick to show only those clubs. Follow one to keep its games on your map and calendar, with a picture you choose.',
        ) +
        formSec(
          'League',
          `<div class="stkinds">${leagues.map(l => chip('league', l, l, FX.leagues.includes(l))).join('')}</div>`,
        ) +
        formSec(
          'Longest price on the game',
          `<div class="stkinds">${PRICES.map(([v, label]) => chip('odds', v, label, FX.odds === v)).join('')}</div>`,
        ) +
        formSec('', '<button class="rw" data-act="fxf.clear"><span class="c-brand">Show everything</span></button>')
      );
    },
  };

  const guard = async work => {
    try {
      await work();
    } catch (e) {
      Groups.say(e);
    }
  };
  addActions('fxf', {
    open() {
      query = '';
      Groups.show('fxfilter');
    },
    following() {
      FX.following = !FX.following;
      again();
    },
    who({ v }) {
      FX.who = toggle(FX.who, v);
      again();
    },
    club({ v }) {
      FX.clubs = toggle(FX.clubs, v);
      again();
    },
    league({ v }) {
      FX.leagues = toggle(FX.leagues, v);
      again();
    },
    odds({ v }) {
      FX.odds = +v;
      again();
    },
    clear() {
      Object.assign(FX, { following: false, who: [], clubs: [], leagues: [], odds: 0 });
      query = '';
      again();
    },
    group() {
      const order = Object.keys(GROUPS);
      twist(() => {
        FX.group = order[(order.indexOf(FX.group) + 1) % order.length];
        save();
        Groups.refilter();
      });
    },
    follow: ({ v }) =>
      guard(async () => {
        await Groups.rpc('follow_set', { p_team: v, p_on: !followed(v) });
        await Groups.loadFollows();
        again();
      }),
  });

  document.addEventListener('input', e => {
    if (!e.target.matches?.('[data-clubsearch]')) return;
    query = e.target.value;
    renderSheet();
  });
  document.addEventListener('change', e => {
    const team = e.target.dataset?.clubphoto,
      file = team && takeFile(e.target);
    if (!file) return;
    guard(async () => {
      let blob;
      try {
        blob = await squarePhoto(file);
      } catch (err) {
        return fault(err.message);
      }
      await Groups.rpc('follow_photo', { p_team: team, p_photo: await Groups.uploadPic(blob) });
      await Groups.loadFollows();
      again();
    });
  });
}
