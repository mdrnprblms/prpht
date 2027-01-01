/* Beta only: group bets, watch parties and events, held by the server. This file keeps what was loaded and loads it again.
   The screens are in group-bets.js and group-events.js, and what a tap does is in group-actions.js, started in that order
   after server-social.js and before invites.js, which adds the WhatsApp and text section to the group bet page. */
import { API } from './api.js';
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, KICK } from './helpers.js';
import { fault } from './dialogs.js';
import { morph } from './pager.js';
import { openSheet, renderSheet } from './sheets.js';
import { H2H } from './games.js';
import { Fixtures } from './fixtures.js';

/* What those files share. */
export const Groups = {
  rpc: null,
  get: null,
  refresh: null,
  uid: null,
  views: [],
  parties: [],
  fixtures: [],
  viewing: null,
  partyId: null,
  chat: { kind: null, id: null },
  draft: '',
  busy: false,
  partyForm: null,
  asking: new Set(), // invites to an event on their way, as "event:friend"
  sports: [],
  friendBets: [],
  follows: [],
  hideBets: false,
  friendsOnly: false,
  calendar: false, // the fixtures page as a month, in place of the map
  month: null, // the month on show, as "2026-12"; this one when null
  off: new Set(), // sports switched off on the fixtures page; none to begin with
  guide: true,
};
export function useGroups() {
  try {
    Groups.off = new Set(JSON.parse(localStorage.getItem('prpht-sports-off') || '[]'));
  } catch {}
  const clips = new Map(); // storage path -> signed address
  const pics = new Map(); // event picture: storage path -> signed address, renewed within the hour
  async function signPics(list) {
    await Promise.all(
      list
        .map(p => p?.photo)
        .filter(path => path && !(Date.now() - pics.get(path)?.at < 50 * 60000))
        .map(async path => {
          const url = await API.signed(path, 'event-photos').catch(() => '');
          if (url) pics.set(path, { url, at: Date.now() });
        }),
    );
  }
  const picOf = p => pics.get(p?.photo)?.url || '';
  const say = e => fault(API.why(e));
  const friends = () => H2H.friends();

  /* The demo's calendar only reads its own made-up times, so teach it real ones too. */
  const iso = s => /^\d{4}-\d\d-\d\dT/.test(s);
  const demoDate = KICK.date,
    demoLabel = KICK.label;
  KICK.date = s => (iso(s) ? new Date(s) : demoDate(s));
  KICK.sortKey = s => KICK.date(s)?.getTime() ?? Number.MAX_VALUE;
  KICK.label = s => {
    if (!iso(s)) return demoLabel(s);
    const d = new Date(s),
      diff = KICK.dayDiff(d),
      clock = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${clock} - ${diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : KICK.stamp(d)}`;
  };

  /* ---- What the demo's screens expect ---- */
  const asSweep = v => ({
    id: String(v.id),
    name: v.name,
    host: v.hosting ? 'You' : v.host,
    event: v.question,
    custom: v.custom,
    runners: v.answers,
    status: v.closed ? 'drawn' : 'open',
    noShare: !v.joined,
    code: v.code,
    pot: v.pot / 100,
    entrants: v.entrants.map(e => ({ who: e.id === Groups.uid ? 'You' : e.name, pick: e.pick })),
    v,
  });
  const view = id => Groups.views.find(v => String(v.id) === String(id));

  function fill() {
    S.sweeps = Groups.views.map(asSweep);
    S.parties = {};
    for (const p of Groups.parties) {
      const entry = (S.parties[p.event] ||= {
        id: p.id,
        where: p.venue,
        when: KICK.label(p.starts),
        match: p.match,
        own: p.own,
        going: p.me_going ? ['You', ...p.going.slice(1)] : p.going,
      });
      entry.pic ||= picOf(p);
    }
  }

  async function update() {
    const [g, f] = await Promise.all([
      Groups.rpc('my_groups'),
      Groups.rpc('friends_bets'),
      Groups.stories.load(Groups.rpc),
    ]);
    takeBets(f);
    takeGroups(g);
    await sign();
  }
  function takeBets(f) {
    Groups.friendBets = f.bets;
    Groups.hideBets = f.hidden;
  }
  function takeGroups(g) {
    // keep the chat already loaded for the page that is open
    Groups.views = g.sweeps.map(v => (String(v.id) === Groups.viewing ? view(Groups.viewing) || v : v));
    Groups.parties = g.parties.map(p =>
      p.id === Groups.partyId ? Groups.parties.find(x => x.id === Groups.partyId) || p : p,
    );
    fill();
  }
  const sign = async () => {
    await signPics([...Groups.parties, ...Groups.views]);
    fill();
  };
  /* Followed clubs, each with the picture chosen for it. */
  async function loadFollows() {
    Groups.follows = await Groups.rpc('my_follows').catch(() => Groups.follows);
    await signPics(Groups.follows);
  }
  async function loadFixtures() {
    await loadFollows();
    const [rows, all] = await Promise.all([Fixtures.load(), Groups.get('sports?select=sport')]);
    Groups.sports = [...new Set(all.map(s => s.sport))].sort();
    // the map draws the next 300
    Groups.fixtures = rows.slice(0, 300).map(r => ({
      id: r.id,
      match: r.match,
      league: r.league,
      sport: r.sport,
      home: r.home,
      away: r.away,
      time: r.starts,
      prices: Object.fromEntries(r.prices.map(p => [p.name, p.odds])),
      answers: r.prices.map(p => p.name), // favourite first
    }));
  }

  const redraw = () => {
    HOOKS.renderFriends();
    HOOKS.renderBar();
    if (S.page === 2) morph($('#p2'), HOOKS.pageFixtures());
    renderSheet();
  };
  async function reload() {
    await update();
    if (Groups.viewing && S.sheet?.type === 'sweep') await loadSweep(Groups.viewing);
    if (Groups.partyId && S.sheet?.type === 'party') await loadParty(Groups.partyId);
    redraw();
  }
  async function loadSweep(id) {
    await takeSweep(await Groups.rpc('sweep_view', { p_id: +id }));
  }
  async function takeSweep(v) {
    const id = v.id;
    Groups.views = view(id) ? Groups.views.map(x => (x.id === v.id ? v : x)) : [v, ...Groups.views];
    await signPics([v]);
    fill();
    if (v.clip && !clips.has(v.clip)) clips.set(v.clip, await API.signed(v.clip).catch(() => ''));
  }
  async function loadParty(id) {
    await takeParty(await Groups.rpc('party_view', { p_id: +id }));
  }
  async function takeParty(p) {
    if (p) Groups.parties = Groups.parties.map(x => (x.id === p.id ? p : x));
    await signPics([p]);
    fill();
  }
  function show(type) {
    if (S.thread) {
      S.thread = null;
      HOOKS.renderThread();
    }
    openSheet(type);
  }
  async function openSweep(id) {
    Groups.viewing = String(id);
    Groups.chat = { kind: null, id: null };
    await loadSweep(Groups.viewing);
    show('sweep');
  }
  async function openParty(id) {
    Groups.partyId = +id;
    Groups.chat = { kind: null, id: null };
    if (!Groups.parties.some(p => p.id === Groups.partyId)) await update();
    await loadParty(Groups.partyId);
    show('party');
  }

  Object.assign(Groups, {
    clips,
    picOf,
    say,
    friends,
    view,
    update,
    loadFixtures,
    loadFollows,
    redraw,
    reload,
    takeBets,
    takeGroups,
    takeSweep,
    takeParty,
    sign,
    loadSweep,
    loadParty,
    show,
    openSweep,
    openParty,
  });
}
