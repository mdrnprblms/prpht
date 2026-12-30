/* Demo only: group bets, watch parties and friends’ bets, all made up. */
import { BRAND } from './brand.js';
import { DATA } from './data.js';
import { money, shuffle, FLAT } from './rules.js';
import { HOOKS } from './hooks.js';
import { S, isPlaced } from './state.js';
import { I, KICK, esc, frac, rnd } from './helpers.js';
import { toast } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { formSec, kv } from './sheets.js';
import { cap } from './games.js';
import { convo, sys } from './demo-friends.js';

export const D = DATA;
export const DEMO_PHOTOS = { dee: 'dee', marcus: 'marcus', priya: 'priya', simon: 'simon' };
/* On top of the ones in data.js. */
/** @type {any[]} */
const EXTRA_FRIEND_BETS = [
  [
    'Priya',
    '4m',
    'li1',
    'Marco',
    'Next Boy Dumped',
    4,
    'Marco to be the next boy dumped from the island',
    'he has done himself no favours',
  ],
  [
    'Aoife',
    '6m',
    'li2',
    'Cassie',
    'Next Girl Dumped',
    3,
    'Cassie to be the next girl dumped from the island',
    'she has not spoken in four episodes',
  ],
  [
    'Dee',
    '12m',
    'li1',
    'Reece',
    'Next Boy Dumped',
    3,
    'Reece to be the next boy dumped from the island',
    'the girls have turned',
  ],
  [
    'Dee',
    '7m',
    'r2',
    'Galopin Des Champs',
    'Gold Cup',
    1.8,
    'Galopin Des Champs to win the Cheltenham Gold Cup',
    'banker of the day',
  ],
  [
    'Marcus',
    '13m',
    'r2',
    'Fastorslow',
    'Gold Cup',
    5,
    'Fastorslow to win the Cheltenham Gold Cup',
    'he has the ground for it',
  ],
  [
    'Simon',
    '18m',
    'r1',
    'Auguste Rodin',
    'King George VI Stakes',
    2.5,
    'Auguste Rodin to win the King George VI Stakes',
    'back on song at Ascot',
  ],
  [
    'Tom',
    '26m',
    'r1',
    'Luxembourg',
    'King George VI Stakes',
    6.5,
    'Luxembourg to win the King George VI Stakes',
    'each way and forget about it',
  ],
  [
    'Aoife',
    '34m',
    'r3',
    'City Of Troy',
    'Guineas Stakes',
    2.1,
    'City Of Troy to win the Guineas Stakes',
    'best horse in the race, simple',
  ],
  [
    'Priya',
    '41m',
    'r5',
    'Paddington',
    'Sussex Stakes',
    1.5,
    'Paddington to win the Sussex Stakes',
    'short but certain',
  ],
  [
    'Simon',
    '48m',
    'r5',
    'Inspiral',
    'Sussex Stakes',
    4.5,
    'Inspiral to win the Sussex Stakes',
    'taking on Paddington, sue me',
  ],
  [
    'Marcus',
    '55m',
    'r6',
    'King Of Steel',
    'Juddmonte International',
    5.5,
    'King Of Steel to win the Juddmonte International',
    'York is made for him',
  ],
  [
    'Dee',
    '1h',
    'f3',
    'Barcelona',
    'Barcelona v Real Madrid',
    2.5,
    'Barcelona to win El Clasico within 90 minutes',
    'at home in this form',
  ],
  [
    'Tom',
    '1h',
    'f3',
    'Real Madrid',
    'Barcelona v Real Madrid',
    2.9,
    'Real Madrid to win away at the Nou Camp',
    'they always find a way',
  ],
  [
    'Aoife',
    '2h',
    'f3',
    'Draw',
    'Barcelona v Real Madrid',
    3.3,
    'El Clasico to finish all square',
    '3-3 and everyone goes home happy',
  ],
  [
    'Simon',
    '2h',
    'f5',
    'Juventus',
    'Juventus v AC Milan',
    2.4,
    'Juventus to beat AC Milan within 90 minutes',
    '1-0 Juve, obviously',
  ],
  [
    'Priya',
    '2h',
    'f6',
    'Marseille',
    'PSG v Marseille',
    6.5,
    'Marseille to win away in Paris',
    'Le Classique is chaos, take the price',
  ],
  [
    'Marcus',
    '3h',
    't2',
    'Sinner',
    'Sinner v Medvedev',
    1.8,
    'Jannik Sinner to beat Daniil Medvedev at the US Open',
    'he does not miss any more',
  ],
  [
    'Dee',
    '3h',
    't2',
    'Medvedev',
    'Sinner v Medvedev',
    2,
    'Daniil Medvedev to beat Jannik Sinner at the US Open',
    'five hours, standing five metres behind the baseline',
  ],
  [
    'Aoife',
    '3h',
    't3',
    'Swiatek',
    'Swiatek v Sabalenka',
    1.4,
    'Iga Swiatek to beat Aryna Sabalenka at Roland Garros',
    'on clay this is not a bet, it is a fact',
  ],
  [
    'Tom',
    '4h',
    't4',
    'Gauff',
    'Gauff v Rybakina',
    2.1,
    'Coco Gauff to beat Elena Rybakina in Melbourne',
    'she has grown up quick',
  ],
  [
    'Simon',
    '4h',
    't6',
    'Pegula',
    'Jabeur v Pegula',
    1.6,
    'Jessica Pegula to beat Ons Jabeur at Indian Wells',
    'boring money is still money',
  ],
  [
    'Priya',
    '4h',
    'c1',
    'England',
    'England v Australia',
    2.8,
    'England to beat Australia in the Ashes test',
    'hope over experience, as always',
  ],
  [
    'Marcus',
    '5h',
    'c1',
    'Australia',
    'England v Australia',
    2.2,
    'Australia to beat England in the Ashes test',
    'sorry Priya',
  ],
  [
    'Dee',
    '5h',
    'c2',
    'India',
    'India v Pakistan',
    1.6,
    'India to beat Pakistan at the T20 World Cup',
    'the batting is ridiculous',
  ],
  [
    'Aoife',
    '6h',
    'c3',
    'Chennai',
    'Chennai v Mumbai',
    1.9,
    'Chennai Super Kings to beat the Mumbai Indians',
    'yellow army',
  ],
  [
    'Tom',
    '6h',
    'b1',
    'Warriors',
    'Lakers v Warriors',
    1.75,
    'The Warriors to beat the Lakers',
    'Curry from the car park',
  ],
  ['Simon', '7h', 'b2', 'Celtics', 'Celtics v Heat', 1.5, 'The Celtics to beat the Heat', 'too deep a squad'],
  ['Priya', '7h', 'b4', 'Nuggets', 'Nuggets v Suns', 1.85, 'The Nuggets to beat the Suns', 'Jokic does what he likes'],
  [
    'Marcus',
    '8h',
    'b3',
    'Real Madrid',
    'Real Madrid v Olympiacos',
    1.65,
    'Real Madrid to beat Olympiacos in the EuroLeague',
    'EuroLeague at 7pm is elite television',
  ],
  [
    'Dee',
    '9h',
    'c5',
    'Perth Scorchers',
    'Perth Scorchers v Sydney Sixers',
    1.75,
    'Perth Scorchers to beat the Sydney Sixers',
    'up at 3am for this, no regrets',
  ],
  [
    'Aoife',
    '10h',
    'li3',
    'Dumping & bombshell',
    'Tonight in the Villa',
    21,
    'Aidan to be dumped and a bombshell to walk in on the same episode',
    'they always do both at once',
  ],
].map(([who, ago, matchId, selection, match, odds, line, note]) => ({
  who,
  ago,
  matchId,
  selection,
  match,
  odds,
  line,
  note,
}));
const agoMinutes = s => parseInt(s, 10) * (s.endsWith('h') ? 60 : s.endsWith('d') ? 1440 : 1) || 0;

/** @type {any[]} */
export const FRIEND_BETS = [...D.friendsFeed, ...EXTRA_FRIEND_BETS].sort(
  (a, b) => agoMinutes(a.ago) - agoMinutes(b.ago),
);

const sweepObj = s => ({ ...s, entrants: s.entrants.map(w => ({ who: w })), pending: [] });

export function seedSweeps() {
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

const inSweep = s => s.entrants.some(e => e.who === 'You');

export const sweepPot = s => (s.status === 'drawn' && typeof s.pot === 'number' ? s.pot : s.entrants.length);

export function joinSweep(id, pick) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s || s.status === 'drawn') return;
  if (inSweep(s)) return toast('You are already in');
  if (S.balance < 1) return toast('Not enough balance');
  S.balance -= 1;
  s.entrants.push({ who: 'You', pick });
  toast(pick ? `You're in · ${pick}` : `Joined · pot now ${money(sweepPot(s))}`);
}

export function drawSweep(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s || s.status === 'drawn') return;
  if (s.entrants.length < 2) return toast('Need at least two entrants');
  const taken = new Set(s.entrants.filter(e => e.pick).map(e => e.pick));
  let pool = shuffle(s.runners.filter(r => !taken.has(r)));
  if (!pool.length) pool = shuffle(s.runners);
  s.entrants.forEach(e => {
    if (!e.pick) e.pick = pool.shift() || s.runners[rnd(0, s.runners.length)];
  });
  const pot = sweepPot(s),
    w = s.entrants[rnd(0, s.entrants.length)];
  s.winner = w.who;
  s.pot = pot;
  s.status = 'drawn';
  if (w.who === 'You') {
    S.balance += pot;
    toast(`You won ${money(pot)}!`);
  } else toast(`${w.who} won ${money(pot)}`);
}

export function sweepChat(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s) return null;
  const cid = 'sw-' + id;
  if (!convo(cid))
    S.convos.unshift({
      id: cid,
      who: s.name,
      color: BRAND.accent,
      group: true,
      members: ['You', ...s.entrants.map(e => e.who).filter(w => w !== 'You')],
      msgs: [
        sys(`${s.event} · ${FLAT} each · no fees`),
        { who: s.host, text: `pot is ${money(sweepPot(s))} and climbing`, t: 'now' },
      ],
    });
  return cid;
}

HOOKS.createGroupBet = function () {
  const n = S.newBet,
    ev = D.sweepEvents[n.event];
  if (S.balance < 1) {
    toast('Not enough balance');
    return false;
  }
  let runners, event;
  if (n.custom) {
    const q = n.question.replace(/\s+/g, ' ').trim();
    if (!q) {
      toast('Write your custom question first');
      return false;
    }
    if (n.responses.length < 2) {
      toast('Add at least two answers');
      return false;
    }
    event = q;
    runners = n.responses.slice();
  } else {
    event = ev.event;
    runners = ev.runners.slice();
  }
  S.balance -= 1;
  const name = n.name.trim() || 'Untitled group bet';
  const sw = {
    id: 'sx' + Date.now(),
    name,
    host: 'You',
    event,
    runners,
    custom: n.custom,
    video: n.video?.url,
    entrants: [{ who: 'You' }, ...[...n.invited].map(w => ({ who: w }))],
    pending: n.phones.map(p => p.display),
    status: 'open',
  };
  S.sweeps.unshift(sw);
  S.convos.unshift({
    id: 'sw-' + sw.id,
    who: name,
    color: BRAND.accent,
    group: true,
    members: ['You', ...n.invited],
    msgs: [
      sys(
        event +
          ` · ${FLAT} each · no fees` +
          (n.custom ? ' · settle by group agreement' : '') +
          (n.phones.length ? ` · ${n.phones.length} invited by text` : ''),
      ),
    ],
  });
  const count = n.invited.size + n.phones.length;
  S.newBet = null;
  toast(`Group bet created · ${count} invited` + (sw.video ? ' · clip attached' : ''));
  return true;
};

const VENUES = ['The Crown & Anchor', 'Mine – big telly', 'The Dog House', 'Priya’s place', 'The Railway Tavern'];

HOOKS.clusters = function () {
  const by = {};
  FRIEND_BETS.forEach((f, i) => (by[f.matchId] = by[f.matchId] || []).push({ ...f, idx: i }));
  const out = [],
    seen = new Set();
  const push = id => {
    if (seen.has(id)) return;
    seen.add(id);
    const info = D.fixtures.find(f => f.id === id),
      bets = by[id] || [];
    if (!info) return;
    const match = bets[0]?.match || info.match;
    if (!out.some(r => r.match === match && r.info.time === info.time)) out.push({ id, info, match, bets });
  };
  FRIEND_BETS.forEach(b => push(b.matchId));
  D.fixtures.filter(f => f.sport !== 'For You' && !D.marketSports.includes(f.sport)).forEach(f => push(f.id));
  return out.sort((a, b) => KICK.sortKey(a.info.time) - KICK.sortKey(b.info.time));
};

export function partyChat(id) {
  const p = S.parties[id],
    cid = 'wp-' + id;
  if (!p) return null;
  if (!convo(cid))
    S.convos.unshift({
      id: cid,
      who: p.match,
      color: BRAND.accent,
      group: true,
      members: ['You', ...p.invited],
      msgs: [sys(`Watch party at ${p.where} · ${p.when}`), { who: p.invited[0] || 'Simon', text: 'in', t: 'now' }],
    });
  return cid;
}

export function organiseParty(id) {
  const row = HOOKS.clusters().find(r => r.id === id);
  if (!row) return;
  const people = [...new Set(row.bets.map(b => b.who))];
  S.parties[id] = {
    where: VENUES[rnd(0, VENUES.length)],
    when: KICK.label(row.info.time),
    going: ['You'],
    match: row.match,
    invited: people,
  };
  partyChat(id);
  toast(`Watch party created · ${people.length} invited`);
}

export function toggleGoing(id) {
  const p = S.parties[id];
  if (!p) return;
  const i = p.going.indexOf('You');
  if (i < 0) {
    p.going.push('You');
    toast("You're going");
  } else {
    p.going.splice(i, 1);
    toast('Left the watch party');
  }
}

HOOKS.mapExpanded = function (rows) {
  const r = rows.find(p => p.id === S.expanded);
  if (!r) return '';
  const party = S.parties[r.id],
    youIn = party && party.going.includes('You');
  const partyHTML = party
    ? `<div class="party"><small>Watch party</small><b>${esc(party.where)}</b><span>${esc(party.when)} · ${party.going.length} going</span>
        <div class="two"><button class="${youIn ? 'ghost' : 'solid'}" data-act="going" data-id="${esc(r.id)}">${youIn ? "You're going" : "I'm in"}</button><button class="ghost" data-act="partychat" data-id="${esc(r.id)}">Group chat</button></div></div>`
    : `<button class="outline wide" data-act="organise" data-id="${esc(r.id)}">Organise watch party</button>`;
  const bets = r.bets.length
    ? `<div class="mxbets">${r.bets
        .map(b => {
          const on = isPlaced(b.matchId, b.selection);
          return `<div class="fb">${avatar(b.who, 24)}<div class="m"><b>${esc(b.who)} · ${esc(b.selection)}</b><span>${esc(b.line)}</span></div>
      <b class="t11 good">${frac(b.odds)}</b><button class="mini ${on ? 'done' : ''}" data-act="copy" data-i="${b.idx}">${on ? 'Copied' : 'Copy'}</button></div>`;
        })
        .join('')}</div>`
    : `<p class="t12 sec">No bets from your friends yet</p>`;
  return `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(r.match)}">
    <div class="mxh"><span>${esc(r.info.league)}</span><span class="bt">${esc(KICK.label(r.info.time))}</span></div><h3>${esc(r.match)}</h3>${partyHTML}${bets}
    <button class="calbtn" data-act="calendar" data-id="${esc(r.id)}">${I.cal}Add to calendar</button>
    <button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
};

HOOKS.sheetSweep = function (id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s) return '';
  const me = s.entrants.find(e => e.who === 'You'),
    drawn = s.status === 'drawn';
  const runners = drawn
    ? `<div class="t13 bold rw"><span class="${s.winner === 'You' ? 'good' : ''}">${s.winner === 'You' ? 'You won ' + money(sweepPot(s)) + '!' : esc(s.winner) + ' won ' + money(sweepPot(s))}</span></div>`
    : me
      ? `<div class="t13 bold rw good">${me.pick ? 'Your pick: ' + esc(me.pick) : "You're in — runners are drawn at random"}</div><button class="rw" data-act="draw" data-id="${id}"><span class="c-brand">Draw it</span></button>`
      : s.runners
          .map(
            r =>
              `<button class="rw" data-act="join" data-id="${id}" data-r="${esc(r)}"><span>${esc(r)}</span><span class="grow"></span><span class="ter">${I.tap}</span></button>`,
          )
          .join('') +
        `<button class="rw" data-act="join" data-id="${id}"><span class="c-brand">Join · ${FLAT}, draw at random</span></button>`;
  return `${formSec('Details', kv('Event', s.event) + kv('Host', s.host) + kv('Pot', money(sweepPot(s))) + kv('Status', cap(s.status)), `Every ${FLAT} goes into the pot and the whole pot goes to the winner. prpht doesn't take a penny – we just run the group chat.`)}
    ${s.video ? formSec('Clip', `<video class="clip" src="${s.video}" controls playsinline></video>`) : ''}
    ${formSec('Runners', runners, s.custom ? 'Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.' : '')}
    ${formSec(`Entrants (${s.entrants.length})`, s.entrants.map(e => `<div class="rw">${avatar(e.who, 28)}<span class="grow">${esc(e.who)}</span>${e.pick ? `<span class="t13 val">${esc(e.pick)}</span>` : ''}</div>`).join(''), s.pending?.length ? `${s.pending.length} invited by text · not in the pot until they join` : '')}
    ${formSec('', `<button class="rw" data-act="sweepchat" data-id="${id}"><span class="c-brand">Group chat</span></button>`)}`;
};

export function sheetNewBet() {
  const n = S.newBet,
    ev = D.sweepEvents[n.event];
  const q = n.custom
    ? `<div class="rw"><input type="text" data-in="question" placeholder="Your question" value="${esc(n.question)}" autocomplete="off"></div>
       <div class="rw"><input type="text" data-in="draftResp" placeholder="Answer option" value="${esc(n.draftResp)}" autocomplete="off"><button class="lnk" data-act="addresp">Add</button></div>
       ${n.responses.length ? `<div class="chips">${n.responses.map((r, i) => `<span class="ch"><span>${esc(r)}</span><button data-act="rmresp" data-i="${i}" aria-label="Remove ${esc(r)}">${I.x}</button></span>`).join('')}</div>` : ''}
       <div class="t11 c-quiet rw">Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.</div>`
    : `<label class="rw pick"><span>Event</span><span class="grow"></span><span class="val">${esc(ev.event)}</span>${I.updown}<select data-in="event" aria-label="Event">${D.sweepEvents.map((e, i) => `<option value="${i}" ${i === n.event ? 'selected' : ''}>${esc(e.event)}</option>`).join('')}</select></label>
       <div class="t11 c-quiet rw">Runners: ${esc(ev.runners.join(' · '))}</div>`;
  const clip = n.video
    ? `<div class="rw"><video class="thumb" src="${n.video.url}#t=0.1" muted preload="metadata"></video><div class="grow"><b class="t14">Video attached</b><small>${esc(n.video.name)}</small></div><button class="t20 ter" data-act="rmvideo" aria-label="Remove video">${I.xfill}</button></div>`
    : `<label class="rw pick"><span class="c-brand t20">${I.video}</span><span>Attach video</span><input type="file" accept="video/*" data-video aria-label="Attach video"></label>`;
  return `${formSec('Name', `<div class="rw"><input type="text" data-in="name" placeholder="e.g. Office sweep" value="${esc(n.name)}" autocomplete="off"></div>`)}
    ${formSec('Question', `<div class="rw"><div class="grow">Custom question<small>Ask your own instead of picking a fixture</small></div><button class="switch" role="switch" aria-checked="${n.custom}" data-act="custom" aria-label="Custom question"></button></div>${q}`)}
    ${formSec('Clip', clip, 'Attach a video — the shout, the celebration, the reason you think this is a lock.')}
    ${formSec(
      'Invite friends',
      D.allFriends
        .map(
          f =>
            `<button class="rw" data-act="invite" data-who="${f}" aria-pressed="${n.invited.has(f)}">${avatar(f, 30)}<span class="grow">${f}</span><span class="tick ${n.invited.has(f) ? 'on' : ''}">${n.invited.has(f) ? I.chkfill : I.circle}</span></button>`,
        )
        .join('') +
        `<div class="rw"><input type="tel" data-in="draftPhone" placeholder="+44 phone number" value="${esc(n.draftPhone)}" inputmode="tel" autocomplete="off"><button class="lnk" data-act="addphone">Add</button></div>` +
        (n.phoneErr ? `<div class="t12 rw bad" role="alert">${esc(n.phoneErr)}</div>` : '') +
        n.phones
          .map(
            (p, i) =>
              `<div class="t13 rw">${I.phone}<span class="grow">${esc(p.display)}</span><button data-act="rmphone" data-i="${i}" class="t20 ter" aria-label="Remove ${esc(p.display)}">${I.xfill}</button></div>`,
          )
          .join(''),
      'Invited by text · not in the pot until they join.',
    )}
    ${formSec('', `<button class="rw cta" data-act="create">Create group bet · ${FLAT}</button>`, `${FLAT} flat entry · the whole pot goes to the winner · 0% fees.`)}`;
}
