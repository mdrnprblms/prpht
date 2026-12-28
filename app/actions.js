/* What people can do to a bet slip, a group bet or a watch party. */
function placeBet(fx, sel) {
  if (S.simulating) return toast('Simulation in progress');
  if (S.settled) startNewSlip();
  const id = `${fx}:${sel.name}`;
  if (S.bets.some(b => b.id === id)) {
    S.bets = S.bets.filter(b => b.id !== id);
    return renderAll();
  }
  S.bets = S.bets.filter(b => b.matchId !== fx);
  S.bets.push({
    id,
    matchId: fx,
    selection: sel.name,
    match: fixture(fx)?.match || '',
    odds: sel.odds,
    stake: null,
    outcome: null,
  });
  renderAll();
}
function startNewSlip() {
  if (S.simulating) return;
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
}
function clearSlip() {
  if (S.simulating) return;
  startNewSlip();
  if (S.sheet?.type === 'slip') closeSheet();
  renderAll();
}
function removeBet(id) {
  if (S.simulating) return;
  if (S.settled) startNewSlip();
  else S.bets = S.bets.filter(b => b.id !== id);
  renderAll();
}
const wait = ms => new Promise(r => setTimeout(r, ms));

async function runSimulation() {
  if (S.simulating) return;
  if (S.settled) return clearSlip();
  if (!S.bets.length) return toast('Add a bet first');
  const legs = S.bets.map(b => ({ ...b, stake: single(b) })),
    acca = accaStake(),
    stake = totalStake(),
    accaAt = accaOdds();
  if (!stake) return toast('Choose a stake first');
  if (stake > S.balance + 1e-9) return toast(`Not enough balance for ${money(stake)}`);
  S.simulating = true;
  S.note = null;
  S.bets.forEach(b => (b.outcome = null));
  S.balance -= stake;
  let returned = 0;
  const outcomes = [];
  renderAll();
  for (const leg of legs) {
    await wait(1100);
    const won = Math.random() < winChance(leg.odds),
      ret = won ? leg.odds * leg.stake : 0;
    outcomes.push(won);
    returned += ret;
    if (won) S.balance += ret;
    const b = S.bets.find(x => x.id === leg.id);
    if (b) b.outcome = won ? { won: true, ret } : { won: false };
    if (leg.stake)
      S.history.unshift({
        label: leg.selection,
        match: leg.match,
        odds: leg.odds,
        stake: leg.stake,
        won,
        returns: ret,
        type: 'Single',
      });
    renderAll();
  }
  if (acca) {
    await wait(1100);
    const w = outcomes.every(Boolean),
      ret = w ? accaAt * acca : 0;
    returned += ret;
    if (w) S.balance += ret;
    S.history.unshift({
      label: `${legs.length}-fold Accumulator`,
      match: legs.map(l => l.selection).join(' / '),
      odds: accaAt,
      stake: acca,
      won: w,
      returns: ret,
      type: 'Acca',
    });
  }
  const net = returned - stake;
  S.simulating = false;
  S.settled = true;
  S.note = { net, returned };
  toast(net >= 0 ? `Up ${money(net)}!` : `Down ${money(Math.abs(net))}`);
  renderAll();
}
const pl = () => S.history.reduce((a, h) => a + (h.returns - h.stake), 0);
function resetDemo() {
  S.balance = 10;
  S.history = [];
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
  S.parties = {};
  S.liked = new Set();
  S.expanded = null;
  S.sweeps = seedSweeps();
  S.convos = JSON.parse(JSON.stringify(D.conversations));
  H2H.matches = [];
  rebuildFeed();
  renderAll();
}
function lastLine(c) {
  const m = c.msgs[c.msgs.length - 1];
  return !m ? '' : m.kindBet ? I.target + esc(m.line) : esc(m.text);
}

/* ---- Group bets: flat £1 entry, whole pot to one winner, no fees ---- */
function joinSweep(id, pick) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s || s.status === 'drawn') return;
  if (inSweep(s)) return toast('You are already in');
  if (S.balance < 1) return toast('Not enough balance');
  S.balance -= 1;
  s.entrants.push({ who: 'You', pick });
  toast(pick ? `You're in · ${pick}` : `Joined · pot now ${money(sweepPot(s))}`);
}
function drawSweep(id) {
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
function sweepChat(id) {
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
        sys(`${s.event} · £1 each · no fees`),
        { who: s.host, text: `pot is ${money(sweepPot(s))} and climbing`, t: 'now' },
      ],
    });
  return cid;
}
function normalisePhone(raw) {
  const digits = String(raw)
    .replace(/[^\d+]/g, '')
    .replace(/(?!^)\+/g, '');
  let bare = digits.replace(/^\+/, '');
  if (bare.length < 10 || bare.length > 13) return null;
  if (bare[0] === '0') bare = '44' + bare.slice(1);
  return bare;
}
function createGroupBet() {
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
          ' · £1 each · no fees' +
          (n.custom ? ' · settle by group agreement' : '') +
          (n.phones.length ? ` · ${n.phones.length} invited by text` : ''),
      ),
    ],
  });
  const count = n.invited.size + n.phones.length;
  S.newBet = null;
  toast(`Group bet created · ${count} invited` + (sw.video ? ' · clip attached' : ''));
  return true;
}

/* ---- Fixtures run-in map + watch parties ---- */
const VENUES = ['The Crown & Anchor', 'Mine – big telly', 'The Dog House', 'Priya’s place', 'The Railway Tavern'];
function clusters() {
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
}
function partyChat(id) {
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
function organiseParty(id) {
  const row = clusters().find(r => r.id === id);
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
function toggleGoing(id) {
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
function addToCalendar(id) {
  const row = clusters().find(r => r.id === id);
  if (!row) return;
  const start = KICK.date(row.info.time) || new Date(Date.now() + 36e5),
    end = new Date(+start + 72e5);
  const at = d =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
  const title = (row.match + (S.parties[id] && !S.parties[id].own ? ' — watch party' : '')).replace(
    /([,;\\])/g,
    '\\$1',
  );
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//prpht//demo//EN',
    'BEGIN:VEVENT',
    `UID:${id}-${+start}@${BRAND.site}`,
    `DTSTAMP:${at(new Date())}`,
    `DTSTART:${at(start)}`,
    `DTEND:${at(end)}`,
    `SUMMARY:${title}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `prpht-${id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Calendar file downloaded');
}
function setTheme(v) {
  S.theme = v;
  if (v === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = v;
  try {
    localStorage.setItem('prpht-theme', v);
  } catch {}
}
