/* Beta only: the fixtures page with real fixtures, and watch parties and events. */
import { FLAT } from './rules.js';
import { BRAND } from './brand.js';
import { API } from './api.js';
import { HOOKS } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, I, KICK, esc, frac } from './helpers.js';
import { fault, toast } from './dialogs.js';
import { morph } from './pager.js';
import { acctBtn, avatar, balance } from './page-foryou.js';
import { renderAll } from './pages.js';
import { SHEETS, formSec, kv, renderSheet } from './sheets.js';
import { Groups } from './server-groups.js';
import { calendarHTML, dayCardHTML, dayKey, monthKey, shiftMonth } from './calendar.js';
import { FX, GROUPS, filterCount, gather, passes, useFixtureFilters } from './fixture-filters.js';
import { hostRow, idOf, whoLink } from './who.js';

export function useGroupEvents() {
  useFixtureFilters();
  /* ---- Fixtures map and watch parties: real fixtures ---- */
  const betsOn = id =>
    Groups.friendBets
      .filter(b => b.event === id && (!FX.who.length || FX.who.includes(b.name)))
      .map(b => ({ who: b.name, selection: b.selection, price: Number(b.price) }));
  /* The followed club playing in a fixture, if any. */
  const followOf = f => Groups.follows.find(x => x.team === f?.home || x.team === f?.away);
  /* An event you typed in yourself for a followed club's game gives way to the real fixture on the same day. */
  const replaced = p =>
    p.own &&
    p.invited <= 1 &&
    Groups.fixtures.some(f => {
      const team = followOf(f)?.team;
      return team && p.match.includes(team) && dayKey(new Date(f.time)) === dayKey(new Date(p.starts));
    });
  /* Your own events have no league or price, so those filters put them away; a club filter goes by their name. */
  const ownShown = p =>
    (!FX.following || Groups.follows.some(f => p.match.includes(f.team))) &&
    !FX.leagues.length &&
    !FX.odds &&
    !FX.who.length &&
    (!FX.clubs.length || FX.clubs.some(c => p.match.includes(c)));
  const rowsShown = () => {
    const wanted = Groups.fixtures.filter(f => !Groups.off.has(f.sport) && passes(f, betsOn(f.id)));
    // the map is the next few unless something is chosen; the calendar has room for all of them
    const all = Groups.calendar || FX.group || filterCount();
    const picked = Groups.friendsOnly
      ? wanted.filter(f => betsOn(f.id).length)
      : wanted.filter((f, i) => all || i < 12 || betsOn(f.id).length || followOf(f));
    const out = picked.map(f => ({ id: f.id, info: f, match: f.match, bets: betsOn(f.id) }));
    // your own watch parties and events stay on the map
    for (const p of Groups.parties)
      if (
        !out.some(r => r.id === p.event) &&
        ownShown(p) &&
        !replaced(p) &&
        (Groups.calendar || +new Date(p.starts) > Date.now())
      )
        out.push({ id: p.event, info: { time: p.starts, league: '' }, match: p.match, bets: betsOn(p.event) });
    return out.sort((a, b) => +new Date(a.info.time) - +new Date(b.info.time));
  };
  HOOKS.clusters = () => {
    const rows = rowsShown();
    return FX.group && !Groups.calendar ? gather(rows, FX.group) : rows;
  };
  /* A day, week or month of games in one circle, with everyone who has bet on any of them around it. */
  function groupNode(pt) {
    const g = pt.row,
      people = [...new Set(g.bets.map(b => b.who))].slice(0, 8),
      n = g.members.length,
      games = n === 1 ? 'game' : 'games';
    const avs = people
      .map((w, k) => {
        // over the top, clear of the name underneath
        const ang = ((-140 + k * (280 / Math.max(1, people.length - 1))) * Math.PI) / 180;
        return `<span class="ringav" style="transform:translate(calc(-50% + ${(Math.cos(ang) * 48).toFixed(1)}px),calc(-50% + ${(Math.sin(ang) * 48).toFixed(1)}px))">${avatar(w, 24)}</span>`;
      })
      .join('');
    return `<div class="node grp" data-key="${esc(g.id)}" data-members="${esc(g.members.map(m => m.id).join('|'))}" style="left:${pt.x}%;top:${pt.y}px"><button data-act="fx" data-id="${esc(g.id)}" aria-expanded="${S.expanded === g.id}" aria-label="${esc(g.match)}, ${n} ${games}">
      <span class="orb">${pt.i === 0 ? '<span class="pulse"></span>' : ''}<span class="ring"></span><span class="glow"></span><span class="orbl"><b>${n}</b><small>${games}</small></span>${avs}</span>
      <span class="nl"><i class="${pt.i === 0 ? 'nx' : ''}">${esc(g.match)}</i><b>${esc(g.members[0].match)}</b>${n > 1 ? `<em>and ${n - 1} more</em>` : ''}</span></button></div>`;
  }
  const groupCard =
    g => `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(g.match)}">
    <h3>${esc(g.match)}</h3>${g.members
      .map(
        m =>
          `<button class="calrow" data-act="fx" data-id="${esc(m.id)}"><i class="${followOf(m.info) ? 'follow' : 'fixture'}"></i><span><b>${esc(m.match)}</b><small>${esc(KICK.label(m.info.time))}</small>${m.bets.map(b => `<span class="calpick">${avatar(b.who, 22)}<span><em>${esc(b.who)}</em> · ${esc(b.selection)} ${frac(b.price)}</span></span>`).join('')}</span></button>`,
      )
      .join('')}<button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
  const demoNode = HOOKS.mapNode;
  HOOKS.mapNode = pt => {
    if (pt.row.members) return groupNode(pt);
    const p = S.parties[pt.row.id],
      follow = followOf(pt.row.info),
      pic = p?.pic || (follow && Groups.picOf(follow));
    let node = demoNode(pt);
    if (follow) node = node.replace('</span></button></div>', () => '<em>★ Following</em></span></button></div>');
    if (p?.own) node = node.replace('<em>● Watch party</em>', '');
    if (!pt.row.bets.length) node = node.replace(/, 0 bets"/, '"');
    // the picture fills the circle; friends who have bet still sit around it
    const centre = pic
      ? `<span class="orbl orbpic"><img src="${esc(pic)}" alt=""></span>`
      : pt.row.bets.length
        ? ''
        : `<span class="orbl"><b>${p ? p.going.length : '+'}</b><small>${p ? 'going' : 'party'}</small></span>`;
    return centre ? node.replace(/<span class="orbl">.*?<\/small><\/span>/, () => centre) : node;
  };
  const oddsHTML = r => {
    const picks = Object.entries(r.info.prices || {});
    if (!picks.length) return '';
    return `<div class="my10 odds ${picks.length <= 3 ? 'row' : 'grid'}">${picks
      .map(
        ([name, price]) =>
          `<button class="odd squish" data-act="group.copy" data-id="${esc(r.id)}" data-v="${esc(name)}" aria-pressed="${isPlaced(r.id, name)}" aria-label="Bet ${FLAT} on ${esc(name)} at ${frac(price)}"><span>${esc(name)}</span><b>${frac(price)}</b></button>`,
      )
      .join('')}</div>
      <button class="outline wide" data-act="group.sweepon" data-id="${esc(r.id)}">Start a group bet on this</button>`;
  };
  const betsHTML = r => {
    if (!r.bets.length) return `<p class="t12 sec">No bets from your friends yet</p>`;
    return `<div class="mxbets">${r.bets
      .map(b => {
        const now = r.info.prices?.[b.selection],
          on = isPlaced(r.id, b.selection);
        return `<div class="fb">${whoLink(idOf(b.who), avatar(b.who, 24), b.who)}<div class="m"><b>${whoLink(idOf(b.who), esc(b.who), b.who)}</b><span>${esc(b.selection)}</span></div>
        <b class="t11 good">${frac(b.price)}</b>${now ? `<button class="mini ${on ? 'done' : ''}" data-act="group.copy" data-id="${esc(r.id)}" data-v="${esc(b.selection)}">${on ? 'Copied' : 'Copy'}</button>` : ''}</div>`;
      })
      .join('')}</div>`;
  };
  /* Sport switches along the top of the fixtures page. */
  const demoFixtures = HOOKS.pageFixtures;
  const chip = (grp, value, label, on) =>
    `<button class="fchip" data-act="group.${grp}" data-v="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;

  try {
    Groups.guide = !localStorage.getItem('prpht-guide-fixtures');
    Groups.calendar = localStorage.getItem('prpht-calendar') === '1';
  } catch {}
  /* What is on, as the calendar lists it. */
  const entries = rows =>
    rows.flatMap(r => {
      const at = KICK.date(r.info.time),
        p = S.parties[r.id];
      if (!at) return [];
      const kind = p?.own ? 'own' : p ? 'party' : r.bets.length ? 'bets' : followOf(r.info) ? 'follow' : 'fixture';
      return [{ id: r.id, title: r.match, kind, at }];
    });
  const guideHTML =
    () => `<button class="mx-scrim" data-act="group.gotit" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="About this page">
    <h3>Upcoming fixtures</h3><p class="guide">See what is coming up and which friends have bet on it. Tap a fixture to make your own bet, start a group bet, or arrange a watch party in person or online. “Add an event” at the bottom puts your own plans here, with a photo if you like.</p>
    <p class="guide">The buttons at the top filter by sport, friends, clubs, league or price, and gather games by day, week or month. Follow a club under Filter to keep its games here. The calendar button shows it all a month at a time.</p>
    <button class="outline wide" data-act="group.gotit">Got it</button></div>`;
  const header =
    shut => `<div class="fxhead" data-key="head" ${shut}><div class="left"><button class="fxhelp" data-act="group.help" aria-label="About this page">?</button>
    <button class="fxhelp" data-act="group.calview" aria-label="Calendar view" aria-pressed="${Groups.calendar}">${I.month}</button></div>
    <img class="logo" src="../logo.svg" alt="${BRAND.name}"><div class="right">${balance()}${acctBtn()}</div></div>`;
  const addEvent = `<button class="hint" data-act="group.newevent">${I.pluscirc}Add an event</button>`;
  HOOKS.mapHint = () => addEvent;
  const monthBody = shut => {
    const rows = HOOKS.clusters(),
      items = entries(rows);
    return `<div class="cal" data-key="cal" ${shut}>${calendarHTML(Groups.month || monthKey(new Date()), items)}</div>
      <button class="calfab squish" data-key="fab" ${shut} data-act="group.newevent" aria-label="Add an event">${I.plus}</button>${HOOKS.mapExpanded(rows) || (S.day ? dayCardHTML(S.day, items) : '')}`;
  };
  const pageBody = shut =>
    `<div class="fchips one" data-key="filters" ${shut} role="group" aria-label="Show fixtures"><button class="fchip" data-act="fxf.open" aria-pressed="${!!filterCount()}">Filter${filterCount() ? ` · ${filterCount()}` : ''}</button><button class="fchip" data-act="fxf.following" aria-pressed="${FX.following}">★ Following</button>${Groups.calendar ? '' : `<button class="fchip" data-act="fxf.group" aria-pressed="${!!FX.group}">Group: ${GROUPS[FX.group]}</button>`}${Groups.sports.map(s => chip('sport', s, s, !Groups.off.has(s))).join('')}${chip('friends', '', 'Friends’ bets only', Groups.friendsOnly)}</div>` +
    (Groups.calendar
      ? monthBody(shut)
      : HOOKS.clusters().length
        ? demoFixtures()
        : `<div class="fill vscroll" data-key="nofix"><p class="p24-16 centred t13 sec">${filterCount() ? 'Nothing matches your filters.' : Groups.friendsOnly ? 'No friends have bets on these sports yet.' : 'No upcoming fixtures for these sports.'}</p>${addEvent}</div>`);
  // behind an open card nothing else on the page can be reached
  HOOKS.pageFixtures = () => {
    const card = Groups.guide && !S.expanded && !S.day,
      shut = card || pageBody('').includes('mx-card') ? 'inert' : '';
    return (
      header(shut) +
      pageBody(shut).replace('id="fixscroll"', card ? 'id="fixscroll" inert' : 'id="fixscroll"') +
      (card ? guideHTML() : '')
    );
  };
  const refilter = () => {
    S.expanded = S.day = null;
    morph($('#p2'), HOOKS.pageFixtures());
    const f = $('#fixscroll');
    if (f) f.scrollTop = f.scrollHeight;
  };

  HOOKS.mapExpanded = rows => {
    // a game may be opened from its group's list, where it is not a row of its own
    const r = rows.find(p => p.id === S.expanded) || rows.flatMap(p => p.members || []).find(p => p.id === S.expanded);
    if (!r) return '';
    if (r.members) return groupCard(r);
    const here = Groups.parties.filter(p => p.event === r.id);
    const own = here.some(p => p.own);
    const cards = here
      .map(
        p => `<div class="party">${Groups.picOf(p) ? `<img class="evpic" src="${esc(Groups.picOf(p))}" alt="">` : ''}<small>${p.own ? 'Event' : 'Watch party'} · ${esc(p.hosting ? 'yours' : p.host)}</small>${p.venue ? `<b>${esc(p.venue)}</b>` : ''}<span>${p.going.length} going</span>
      <div class="two"><button class="${p.me_going ? 'ghost' : 'solid'}" data-act="group.going" data-id="${p.id}">${p.me_going ? "You're going" : "I'm in"}</button><button class="ghost" data-act="group.party" data-id="${p.id}">Details</button></div></div>`,
      )
      .join('');
    return `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(r.match)}">
      <div class="mxh"><span>${esc(r.info.league)}</span><span class="bt">${esc(KICK.label(r.info.time))}</span></div><h3>${esc(r.match)}</h3>${cards}
      ${oddsHTML(r)}
      ${own ? '' : betsHTML(r)}
      ${own || here.some(p => p.hosting) ? '' : `<button class="outline wide" data-act="group.organise" data-id="${esc(r.id)}">Organise watch party</button>`}
      <button class="calbtn" data-act="calendar" data-id="${esc(r.id)}">${I.cal}Add to calendar</button>
      <button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
  };
  /* Swiping the month sideways turns it. */
  let from = null;
  document.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      from = e.touches.length === 1 && e.target.closest?.('.calgrid') ? { x: t.clientX, y: t.clientY } : null;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchend',
    e => {
      if (!from) return;
      const dx = e.changedTouches[0].clientX - from.x,
        dy = e.changedTouches[0].clientY - from.y;
      from = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) turnMonth(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  const turnMonth = by => {
    Groups.month = by ? shiftMonth(Groups.month || monthKey(new Date()), by) : monthKey(new Date());
    morph($('#p2'), HOOKS.pageFixtures());
  };
  const photoRow = (preview, target) =>
    `<label class="rw pick">${preview ? `<img class="evpic" src="${esc(preview)}" alt="">` : ''}<span class="c-brand">${preview ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" data-eventphoto="${target}" aria-label="Event photo"></label>`;
  function partyBody() {
    const f = Groups.partyForm;
    const field = (key, type, hint, label, max) =>
      `<div class="rw"><input type="${type}" data-gin="${key}" ${max ? `maxlength="${max}"` : ''} placeholder="${hint}" aria-label="${label}" value="${esc(f[key])}" autocomplete="off"></div>`;
    // one party each for a fixture, so those already being hosted are left out
    const choice = Groups.fixtures.filter(
      x => x.id === f.event || !Groups.parties.some(p => p.hosting && p.event === x.id),
    );
    const what =
      f.choose && choice.length
        ? `<label class="rw pick"><span>For</span><span class="grow"></span><span class="val">${esc(choice.find(x => x.id === f.event)?.match || 'Your own event')}</span>${I.updown}<select data-gin="event" aria-label="What it is for"><option value="">Your own event</option>${choice.map(x => `<option value="${esc(x.id)}" ${x.id === f.event ? 'selected' : ''}>${esc(x.match)} · ${esc(KICK.label(x.time))}</option>`).join('')}</select></label>`
        : '';
    const place = (v, label) =>
      `<button role="radio" aria-checked="${f.online === (v === 'online')}" data-act="group.place" data-v="${v}">${label}</button>`;
    return (
      (what || !f.event
        ? formSec('Event', what + (f.event ? '' : field('title', 'text', 'e.g. Quiz night', 'Name', 60)))
        : '') +
      (f.event ? '' : formSec('When', field('when', 'datetime-local', '', 'Date and time'))) +
      formSec(
        'Where',
        `<div class="rw"><div class="seg" role="radiogroup" aria-label="Where">${place('here', 'In person')}${place('online', 'Online')}</div></div>` +
          (f.online
            ? field('venue', 'text', 'e.g. Discord or FaceTime', 'How to join', 70)
            : field('venue', 'text', f.event ? 'e.g. mine, or the pub' : 'e.g. the pub (optional)', 'Where', 80)),
        f.online ? 'Optional. You can send a link in the group chat once it is made.' : '',
      ) +
      formSec('Photo', photoRow(f.preview, 'new'), 'Shown on the fixtures page to the people invited.') +
      (Groups.friends().length
        ? formSec(
            'Invite',
            Groups.friends()
              .map(
                p =>
                  `<button class="rw" data-act="group.pickguest" data-v="${p.id}" aria-pressed="${f.invited.has(p.id)}">${avatar(p.name, 30)}<span class="grow">${esc(p.name)}</span><span class="tick ${f.invited.has(p.id) ? 'on' : ''}">${f.invited.has(p.id) ? I.chkfill : I.circle}</span></button>`,
              )
              .join(''),
          )
        : '') +
      formSec(
        '',
        `<button class="rw cta" data-act="group.makeparty" ${Groups.busy ? 'disabled' : ''}>${Groups.busy ? 'Creating…' : f.event ? 'Create watch party' : 'Create event'}</button>`,
      )
    );
  }
  const partySheet = (title, what, typed) => ({
    title,
    left: 'Cancel',
    label: title,
    discard: `Discard this ${what}?`,
    dirty: () => !!Groups.partyForm && typed(Groups.partyForm),
    body: partyBody,
  });
  SHEETS.organise = partySheet('Watch party', 'watch party', f => !!(f.venue.trim() || f.blob));
  SHEETS.newevent = partySheet('New event', 'event', f => !!(f.title.trim() || f.venue.trim() || f.blob));
  function startForm(event, day) {
    // from a day in the calendar: that evening, unless it has already gone
    const when = day && (day > dayKey(new Date()) || new Date().getHours() < 19) ? `${day}T19:00` : '';
    Groups.partyForm = {
      event,
      title: '',
      when,
      venue: '',
      blob: null,
      preview: '',
      path: null,
      key: crypto.randomUUID(),
      online: false,
      choose: !event, // from the map it is for that fixture; anywhere else it can be for one
      invited: new Set(Groups.friends().map(f => f.id)),
    };
    S.expanded = S.day = null;
    renderAll();
    Groups.show(event ? 'organise' : 'newevent');
  }
  async function uploadPic(blob) {
    const path = `${Groups.uid}/${crypto.randomUUID()}.jpg`;
    await API.upload(path, blob, 'event-photos');
    return path;
  }
  async function makeParty() {
    const f = Groups.partyForm,
      starts = f.event ? null : new Date(f.when);
    if (!f.event && !f.title.trim()) return fault('Give it a name');
    if (!f.event && !(+starts > Date.now())) return fault('Choose a date and time in the future');
    const venue = f.online ? ['Online', f.venue.trim()].filter(Boolean).join(': ') : f.venue;
    if (f.event && !venue.trim()) return fault('Say where first');
    Groups.busy = true;
    renderSheet();
    let id;
    // each step goes in the usage record, so a save that stops can be traced
    const note = what => Groups.rpc('trace', { p_what: what.slice(0, 60) }).catch(() => {});
    try {
      note('event: saving');
      if (f.blob && !f.path) f.path = await uploadPic(f.blob);
      const friends_ = [...f.invited];
      if (f.event) {
        id = await Groups.rpc('party_create', { p_event: f.event, p_venue: venue, p_friends: friends_ });
        if (f.path) await Groups.rpc('party_photo', { p_id: id, p_photo: f.path });
      } else
        id = await API.sure('event_create', {
          p_title: f.title,
          p_starts: starts.toISOString(),
          p_venue: venue,
          p_friends: friends_,
          p_photo: f.path,
          p_key: f.key,
        });
      note('event: saved');
    } catch (e) {
      note('event: ' + e.message);
      throw e;
    } finally {
      Groups.busy = false;
      renderSheet();
    }
    const made = f.event ? 'Watch party created' : 'Event created';
    await Groups.update();
    Groups.redraw();
    await Groups.openParty(id);
    toast(made);
  }
  /* The host can ask more friends until it starts. Everyone is listed, so you can see who has been asked. */
  function inviteMore(p) {
    if (!p.hosting || !p.guests || +new Date(p.starts) <= Date.now() || !Groups.friends().length) return '';
    return formSec(
      'Invite friends',
      Groups.friends()
        .map(f => {
          const asked = p.guests.includes(f.id) || Groups.asking.has(`${p.id}:${f.id}`);
          return `<button class="rw" data-act="group.addguest" data-id="${p.id}" data-v="${f.id}" ${asked ? 'disabled' : ''}>${avatar(f.name, 28)}<span class="grow">${esc(f.name)}</span><span class="${asked ? 'ter' : 'c-brand'}">${asked ? 'Invited' : 'Invite'}</span></button>`;
        })
        .join(''),
    );
  }
  SHEETS.party = {
    title: 'Event',
    right: 'Done',
    label: 'Event',
    body: () => {
      const p = Groups.parties.find(x => x.id === Groups.partyId);
      if (!p) return '';
      return (
        formSec(
          'Details',
          kv(p.own ? 'Name' : 'Match', p.match) +
            (p.venue ? kv('Where', p.venue) : '') +
            kv('When', KICK.label(p.starts)) +
            hostRow(p.hosting ? 'You' : p.host),
        ) +
        (p.hosting
          ? formSec('Photo', photoRow(Groups.picOf(p), p.id))
          : Groups.picOf(p)
            ? formSec('Photo', `<img class="evphoto" src="${esc(Groups.picOf(p))}" alt="">`)
            : '') +
        formSec(
          '',
          Groups.action('going', p.me_going ? "You're going. Tap to drop out" : "I'm in", p.id) +
            Groups.action('chat', 'Group chat'),
        ) +
        formSec(
          `Going (${p.going.length} of ${p.invited})`,
          p.going
            .map(
              n =>
                `<div class="rw">${whoLink(idOf(n), `${avatar(n, 28)}<span class="grow">${esc(n)}</span>`, n)}</div>`,
            )
            .join(''),
        ) +
        inviteMore(p) +
        formSec(
          '',
          `<button class="rw" data-act="calendar" data-id="${esc(p.event)}"><span class="c-brand">Add to calendar</span></button>` +
            (p.hosting ? Groups.action('storyparty', 'Add to your story', p.id) : '') +
            (p.hosting
              ? Groups.action('unparty', p.own ? 'Cancel the event' : 'Cancel the watch party', '', 'destr')
              : ''),
        )
      );
    },
  };

  Object.assign(Groups, { refilter, turnMonth, startForm, uploadPic, photoRow, makeParty });
}
