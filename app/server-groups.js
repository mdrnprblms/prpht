/* Beta only: group bets, sweeps and watch parties, held by the server.
   It reuses the demo's screens, replacing the functions that fed them. Loaded after server-social.js
   and before invites.js, which adds the WhatsApp and text section to the group bet page. */
let useServerGroups, groupsHTML, groupCard, storiesHTML;
(() => {
  let rpc,
    get,
    refresh,
    uid = null;
  let views = [],
    parties = [],
    fixtures = [];
  let viewing = null,
    partyId = null,
    chat = { kind: null, id: null },
    draft = '',
    busy = false;
  let partyForm = null;
  let sports = [],
    friendBets = [],
    hideBets = false,
    friendsOnly = false;
  let off = new Set(); // sports switched off on the fixtures page; none to begin with
  try {
    off = new Set(JSON.parse(localStorage.getItem('prpht-sports-off') || '[]'));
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
    entrants: v.entrants.map(e => ({ who: e.id === uid ? 'You' : e.name, pick: e.pick })),
    v,
  });
  const view = id => views.find(v => String(v.id) === String(id));

  function fill() {
    S.sweeps = views.map(asSweep);
    S.parties = {};
    for (const p of parties) {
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
    const [g, f] = await Promise.all([rpc('my_groups'), rpc('friends_bets'), stories.load(rpc)]);
    friendBets = f.bets;
    hideBets = f.hidden;
    // keep the chat already loaded for the page that is open
    views = g.sweeps.map(v => (String(v.id) === viewing ? view(viewing) || v : v));
    parties = g.parties.map(p => (p.id === partyId ? parties.find(x => x.id === partyId) || p : p));
    await signPics(parties);
    fill();
  }
  async function loadFixtures() {
    const [rows, all] = await Promise.all([Fixtures.load(), get('sports?select=sport')]);
    sports = [...new Set(all.map(s => s.sport))].sort();
    // the map draws the next 300
    fixtures = rows.slice(0, 300).map(r => ({
      id: r.id,
      match: r.match,
      league: r.league,
      sport: r.sport,
      time: r.starts,
      prices: Object.fromEntries(r.prices.map(p => [p.name, p.odds])),
      answers: r.prices.map(p => p.name), // favourite first
    }));
  }

  const redraw = () => {
    renderFriends();
    renderBar();
    if (S.page === 2) morph($('#p2'), pageFixtures());
    renderSheet();
  };
  async function reload() {
    await update();
    if (viewing && S.sheet?.type === 'sweep') await loadSweep(viewing);
    if (partyId && S.sheet?.type === 'party') await loadParty(partyId);
    redraw();
  }
  async function loadSweep(id) {
    const v = await rpc('sweep_view', { p_id: +id });
    views = view(id) ? views.map(x => (x.id === v.id ? v : x)) : [v, ...views];
    fill();
    if (v.clip && !clips.has(v.clip)) clips.set(v.clip, await API.signed(v.clip).catch(() => ''));
  }
  async function loadParty(id) {
    const p = await rpc('party_view', { p_id: +id });
    if (p) parties = parties.map(x => (x.id === p.id ? p : x));
    await signPics([p]);
    fill();
  }
  function show(type) {
    if (S.thread) {
      S.thread = null;
      renderThread();
    }
    openSheet(type);
  }
  async function openSweep(id) {
    viewing = String(id);
    chat = { kind: null };
    await loadSweep(viewing);
    show('sweep');
  }
  async function openParty(id) {
    partyId = +id;
    chat = { kind: null };
    if (!parties.some(p => p.id === partyId)) await update();
    await loadParty(partyId);
    show('party');
  }

  /* ---- Friends page and messages ---- */
  const stateOf = v =>
    v.status === 'settled'
      ? v.won
        ? `You won ${pounds(v.won)}`
        : `Result: ${v.answer}`
      : v.status === 'refunded'
        ? 'Called off. Stakes returned'
        : v.status === 'proposed'
          ? v.joined && !v.hosting && v.voted == null
            ? 'Your call on the result'
            : 'Waiting for agreement'
          : v.closed
            ? 'Waiting for the result'
            : v.joined
              ? 'You are in'
              : 'You are invited';
  const row = (act, id, title, sub, right, pic) =>
    `<button class="convo" data-key="g${act}${id}" data-grp="${act}" data-id="${id}">${pic ? `<img class="evpic" src="${esc(pic)}" alt="">` : initial(title, 44)}<div class="m"><b>${esc(title)}</b><span>${esc(sub)}</span></div><small class="ter">${right}</small>${I.chevR}</button>`;
  groupsHTML = () => {
    const open = v => v.status === 'open' || v.status === 'proposed';
    const list = [...views].sort((a, b) => open(b) - open(a) || b.id - a.id).slice(0, 12);
    return (
      (list.length
        ? `<div class="msg-h"><small>GROUP BETS</small></div>` +
          list.map(v => row('open', v.id, v.name, stateOf(v), pounds(v.pot))).join('')
        : '') +
      (parties.length
        ? `<div class="msg-h"><small>EVENTS</small></div>` +
          parties
            .map(p =>
              row(
                'party',
                p.id,
                p.match,
                [p.venue, KICK.label(p.starts)].filter(Boolean).join(' · '),
                `${p.going.length} going`,
                picOf(p),
              ),
            )
            .join('')
        : '') +
      (list.length || parties.length ? `<div class="msg-h"><small>FRIENDS</small></div>` : '')
    );
  };
  groupCard =
    m => `<div class="bub ${m.mine ? 'me' : ''}" data-key="m${m.id}"><div class="bb"><div class="h">${m.sweep_id ? I.trophy + 'Group bet' : I.cal + (m.body.startsWith('Event:') ? 'Event' : 'Watch party')}</div><p>${esc(m.body)}</p><div class="f">
    <button class="gb" data-grp="${m.sweep_id ? 'open' : 'party'}" data-id="${m.sweep_id || m.party_id}">See</button></div></div></div>`;

  /* ---- The group bet page ---- */
  const action = (grp, label, value = '', cls = '') =>
    `<button class="rw ${cls}" data-grp="${grp}" data-v="${esc(value)}"><span ${cls ? '' : 'style="color:var(--brand-text)"'}>${label}</span></button>`;
  const note = (text, cls = '') =>
    `<div class="rw ${cls}" style="font-size:.7647rem;font-weight:700">${esc(text)}</div>`;

  sheetSweep = id => {
    const v = view(id);
    if (!v) return '';
    const status =
      v.status === 'settled'
        ? `Result: ${v.answer}`
        : v.status === 'refunded'
          ? 'Refunded'
          : v.status === 'proposed'
            ? `Proposed: ${v.answer}`
            : v.closed
              ? 'Waiting for the result'
              : 'Open';
    let answers;
    if (!v.joined && !v.closed)
      answers = formSec(
        'Pick to join · £1',
        v.answers
          .map(
            a =>
              `<button class="rw" data-grp="join" data-v="${esc(a)}"><span>${esc(a)}</span><span class="grow"></span><span class="ter">${I.tap}</span></button>`,
          )
          .join('') + action('join', 'Join · £1, draw my pick'),
        'Your £1 goes into the pot. Correct picks share it.',
      );
    else if (v.status === 'settled')
      answers = formSec(
        '',
        note(v.won ? `You won ${pounds(v.won)}` : `The result was ${v.answer}`, v.won ? 'good' : ''),
      );
    else if (v.status === 'refunded')
      answers = formSec('', note(v.joined ? 'Called off. Your £1 came back.' : 'Called off.'));
    else if (v.status === 'proposed')
      answers = formSec(
        'Result',
        note(`The host says: ${v.answer}`) +
          (v.joined && !v.hosting && v.voted == null
            ? action('agree', 'Agree') + action('dispute', 'Dispute', '', 'destr')
            : note(v.voted == null ? 'Waiting for the others to agree' : `You ${v.voted ? 'agreed' : 'disputed'}`)),
        `Most of the others must agree by ${new Date(v.decide_by).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}, or every £1 is returned.`,
      );
    else if (v.joined) answers = formSec('', note(`Your pick: ${v.pick}`, 'good'));
    else answers = formSec('', note('Entries have closed'));
    const propose =
      v.custom && v.hosting && v.status === 'open' && v.entrants.length > 1
        ? formSec(
            'What happened?',
            v.answers.map(a => action('propose', esc(a), a)).join(''),
            'The others then agree or dispute it.',
          )
        : '';
    const inIt = new Set(v.entrants.map(e => e.id));
    const askable = v.joined && !v.closed ? friends().filter(f => !inIt.has(f.id)) : [];
    const ask = askable.length
      ? formSec(
          'Invite friends on prpht',
          askable
            .map(
              f =>
                `<button class="rw" data-grp="ask" data-v="${f.id}">${avatar(f.name, 28)}<span class="grow">${esc(f.name)}</span><span style="color:var(--brand-text)">Invite</span></button>`,
            )
            .join(''),
        )
      : '';
    const clip = v.clip && clips.get(v.clip);
    return (
      formSec(
        'Details',
        kv('Question', v.question) +
          kv('Host', v.hosting ? 'You' : v.host) +
          kv('Pot', pounds(v.pot)) +
          kv('Status', status) +
          (v.starts ? kv('Entries close', KICK.label(v.starts)) : ''),
        'Every £1 goes into the pot and the pot is shared by whoever picked the result. prpht takes nothing. If nobody is right, everyone is refunded.',
      ) +
      (clip
        ? formSec(
            'Clip',
            `<video src="${esc(clip)}" controls playsinline preload="metadata" style="display:block;width:100%;height:190px;background:#000"></video>`,
            'Seen only by people in this bet. Deleted after 30 days.',
          )
        : '') +
      answers +
      propose +
      formSec(
        `Entrants (${v.entrants.length})`,
        v.entrants
          .map(
            e =>
              `<div class="rw">${avatar(e.name, 28)}<span class="grow">${esc(e.id === uid ? 'You' : e.name)}</span><span class="val" style="font-size:.7647rem">${esc(e.pick)}${e.won ? ' · ' + pounds(e.won) : e.confirmed === true ? ' · agreed' : e.confirmed === false ? ' · disputed' : ''}</span></div>`,
          )
          .join(''),
      ) +
      (v.joined
        ? formSec(
            '',
            action('storysweep', 'Add to your story', v.id) +
              action('chat', `Group chat${v.chat.length ? ` (${v.chat.length})` : ''}`),
          )
        : '') +
      ask +
      (v.hosting && v.status === 'open' && !v.closed
        ? formSec('', action('cancel', 'Call it off and refund everyone', '', 'destr'))
        : '')
    );
  };
  SHEETS.sweep = { title: 'Group bet', right: 'Done', label: 'Group bet', body: () => sheetSweep(viewing) };

  /* ---- Group chat ---- */
  const chatMessages = () =>
    chat.kind === 'sweep' ? view(chat.id)?.chat || [] : parties.find(p => p.id === +chat.id)?.chat || [];
  const chatPlace = () => `${chat.kind}-${chat.id}`;
  function chatBody() {
    const going = Outbox.html(chatPlace(), chatMessages());
    const list = chatMessages()
      .map(
        m => `<div class="bub ${m.mine ? 'me' : ''}" data-key="c${m.id}"><div class="tcol">${m.mine ? '' : `<small class="who">${esc(m.name)}</small>`}
      <div class="tb" ${m.mine ? 'style="background:var(--accent-bubble)"' : ''} ${m.deleted ? '' : 'data-hold'}>${m.deleted ? '<i class="ter">Message deleted</i>' : esc(m.body)}</div>${m.deleted ? '' : `<small class="ts"><button class="dots" data-grp="more" data-v="${m.id}" aria-label="Message options">${I.dots}</button></small>`}</div></div>`,
      )
      .join('');
    return `<div class="gchat"><div style="padding:8px 16px"><button class="lnk" data-grp="${chat.kind === 'sweep' ? 'open' : 'party'}" data-id="${chat.id}">Back</button></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:8px;padding:0 12px 8px">${list + going || '<p class="sec" style="font-size:.7647rem">No messages yet</p>'}</div>
      <div class="composer" data-key="gcomposer" style="position:sticky;bottom:calc(-24px - var(--safe-bot))"><input type="text" data-gin="chat" maxlength="500" placeholder="Message" autocomplete="off" aria-label="Message" value="${esc(draft)}"><button class="send" data-grp="say" aria-label="Send">${I.up}</button></div></div>`;
  }
  SHEETS.chat = { title: 'Group chat', right: 'Done', label: 'Group chat', body: chatBody };

  /* ---- New group bet ---- */
  function newBody() {
    const n = S.newBet;
    n.key ||= crypto.randomUUID();
    n.pick ??= '';
    n.eventId ||= fixtures[0]?.id || '';
    const ev = fixtures.find(f => f.id === n.eventId);
    const answers = n.custom ? n.responses : ev?.answers || [];
    const q = n.custom
      ? `<div class="rw"><input type="text" data-in="question" maxlength="200" placeholder="Your question" value="${esc(n.question)}" autocomplete="off"></div>
         <div class="rw"><input type="text" data-in="draftResp" maxlength="60" placeholder="Answer option" value="${esc(n.draftResp)}" autocomplete="off"><button class="lnk" data-act="addresp">Add</button></div>
         ${n.responses.length ? `<div class="chips">${n.responses.map((r, i) => `<span class="ch"><span>${esc(r)}</span><button data-act="rmresp" data-i="${i}" aria-label="Remove ${esc(r)}">${I.x}</button></span>`).join('')}</div>` : ''}`
      : ev
        ? `<label class="rw pick"><span>Event</span><span class="grow"></span><span class="val">${esc(ev.match)}</span>${I.updown}<select data-in="eventId" aria-label="Event">${fixtures.map(f => `<option value="${esc(f.id)}" ${f.id === n.eventId ? 'selected' : ''}>${esc(f.match)} · ${esc(KICK.label(f.time))}</option>`).join('')}</select></label>`
        : `<div class="rw ter" style="font-size:.7647rem">No upcoming fixtures. Ask your own question.</div>`;
    const mine = answers.includes(n.pick) ? n.pick : '';
    const pick = answers.length
      ? `<label class="rw pick"><span>Your pick</span><span class="grow"></span><span class="val">${esc(mine || 'Draw it for me')}</span>${I.updown}<select data-in="pick" aria-label="Your pick"><option value="">Draw it for me</option>${answers.map(a => `<option ${a === mine ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`
      : '';
    const video = n.video
      ? `<div class="rw"><video class="thumb" src="${n.video.url}#t=0.1" muted preload="metadata"></video><div class="grow"><b style="font-size:.8235rem">Video attached</b><small>${esc(n.video.name)}</small></div><button class="ter" data-act="rmvideo" style="font-size:1.1765rem" aria-label="Remove video">${I.xfill}</button></div>`
      : `<label class="rw pick"><span style="color:var(--brand-text);font-size:1.1765rem">${I.video}</span><span>Attach video</span><input type="file" accept="video/mp4,video/quicktime,video/webm" data-video aria-label="Attach video"></label>`;
    const invite =
      friends()
        .map(
          f =>
            `<button class="rw" data-act="invite" data-who="${f.id}" aria-pressed="${n.invited.has(f.id)}">${avatar(f.name, 30)}<span class="grow">${esc(f.name)}</span><span style="font-size:1.2941rem;color:${n.invited.has(f.id) ? 'var(--accent)' : 'rgba(var(--p),.25)'}">${n.invited.has(f.id) ? I.chkfill : I.circle}</span></button>`,
        )
        .join('') +
      `<div class="rw"><input type="tel" data-in="draftPhone" placeholder="+44 phone number" value="${esc(n.draftPhone)}" inputmode="tel" autocomplete="off"><button class="lnk" data-act="addphone">Add</button></div>` +
      (n.phoneErr ? `<div class="rw bad" style="font-size:.7059rem" role="alert">${esc(n.phoneErr)}</div>` : '') +
      n.phones
        .map(
          (p, i) =>
            `<div class="rw" style="font-size:.7647rem">${I.phone}<span class="grow">${esc(p.display)}</span><button data-act="rmphone" data-i="${i}" class="ter" style="font-size:1.1765rem" aria-label="Remove ${esc(p.display)}">${I.xfill}</button></div>`,
        )
        .join('');
    return (
      formSec(
        'Name',
        `<div class="rw"><input type="text" data-in="name" maxlength="60" placeholder="e.g. Office sweep" value="${esc(n.name)}" autocomplete="off"></div>`,
      ) +
      formSec(
        'Question',
        `<div class="rw"><div class="grow">Custom question<small>Ask your own instead of picking a fixture</small></div><button class="switch" role="switch" aria-checked="${n.custom}" data-act="custom" aria-label="Custom question"></button></div>${q}${pick}`,
        n.custom
          ? 'You say what happened and the others agree. Without agreement in 48 hours, every £1 is returned.'
          : 'Settled automatically from the result.',
      ) +
      formSec('Clip', video, 'Up to 25 MB. Seen only by people in this bet. Deleted after 30 days.') +
      formSec('Invite friends', invite, 'Numbers get a WhatsApp or text from your own phone once the bet is made.') +
      formSec(
        '',
        `<button class="rw cta" data-act="create" ${busy ? 'disabled' : ''}>${busy ? 'Creating…' : 'Create group bet · £1'}</button>`,
        '£1 flat entry · the pot goes to the winners · 0% fees.',
      )
    );
  }
  SHEETS.newbet.body = newBody;

  async function create() {
    const n = S.newBet,
      custom = n.custom;
    if (custom && !n.question.trim()) return fault('Write your question first');
    if (custom && n.responses.length < 2) return fault('Add at least two answers');
    if (!custom && !n.eventId) return fault('No fixture to bet on');
    const file = n.video && n.file;
    if (file && file.size > 25 * 1024 * 1024) return fault('That video is over 25 MB');
    busy = true;
    renderSheet();
    try {
      if (file && !n.path) {
        const path = `${uid}/${crypto.randomUUID()}.${file.type === 'video/webm' ? 'webm' : file.type === 'video/quicktime' ? 'mov' : 'mp4'}`;
        await API.upload(path, file);
        n.path = path;
      }
      const answers = custom ? n.responses : fixtures.find(f => f.id === n.eventId)?.answers || [];
      const id = await rpc('sweep_create', {
        p_name: n.name,
        p_event: custom ? null : n.eventId,
        p_question: custom ? n.question : null,
        p_answers: custom ? n.responses : null,
        p_pick: answers.includes(n.pick) ? n.pick : null,
        p_video: file ? n.path : null,
        p_key: n.key,
      });
      const phones = n.phones.slice(),
        invited = [...n.invited];
      S.newBet = null;
      for (const f of invited) await rpc('sweep_invite', { p_id: id, p_friend: f }).catch(say);
      viewing = String(id);
      await loadSweep(viewing);
      await refresh();
      closeSheet();
      renderAll();
      toast('Group bet created');
      offerSweep(viewing, phones);
    } catch (e) {
      busy = false;
      return say(e);
    }
    busy = false;
    renderSheet();
  }
  createGroupBet = () => {
    if (!busy) create();
    return false;
  }; // the form stays until the server has it

  /* ---- Fixtures map and watch parties: real fixtures ---- */
  const betsOn = id =>
    friendBets.filter(b => b.event === id).map(b => ({ who: b.name, selection: b.selection, price: Number(b.price) }));
  clusters = () => {
    const wanted = fixtures.filter(f => !off.has(f.sport));
    const picked = friendsOnly
      ? wanted.filter(f => betsOn(f.id).length)
      : wanted.filter((f, i) => i < 12 || betsOn(f.id).length);
    const out = picked.map(f => ({ id: f.id, info: f, match: f.match, bets: betsOn(f.id) }));
    // your own watch parties stay on the map whatever is filtered
    for (const p of parties)
      if (!out.some(r => r.id === p.event) && new Date(p.starts) > Date.now())
        out.push({ id: p.event, info: { time: p.starts, league: '' }, match: p.match, bets: betsOn(p.event) });
    return out.sort((a, b) => new Date(a.info.time) - new Date(b.info.time));
  };
  const demoNode = mapNode;
  mapNode = pt => {
    const p = S.parties[pt.row.id];
    let node = demoNode(pt);
    if (p?.own) node = node.replace('<em>● Watch party</em>', '');
    if (!pt.row.bets.length) node = node.replace(/, 0 bets"/, '"');
    // the picture fills the circle; friends who have bet still sit around it
    const centre = p?.pic
      ? `<span class="orbl orbpic"><img src="${esc(p.pic)}" alt=""></span>`
      : pt.row.bets.length
        ? ''
        : `<span class="orbl"><b>${p ? p.going.length : '+'}</b><small>${p ? 'going' : 'party'}</small></span>`;
    return centre ? node.replace(/<span class="orbl">.*?<\/small><\/span>/, () => centre) : node;
  };
  const oddsHTML = r => {
    const picks = Object.entries(r.info.prices || {});
    if (!picks.length) return '';
    return `<div class="odds ${picks.length <= 3 ? 'row' : 'grid'}" style="margin:10px 0">${picks
      .map(
        ([name, price]) =>
          `<button class="odd squish" data-grp="copy" data-id="${esc(r.id)}" data-v="${esc(name)}" aria-pressed="${isPlaced(r.id, name)}" aria-label="Bet £1 on ${esc(name)} at ${frac(price)}"><span>${esc(name)}</span><b>${frac(price)}</b></button>`,
      )
      .join('')}</div>
      <button class="outline wide" data-grp="sweepon" data-id="${esc(r.id)}">Start a group bet on this</button>`;
  };
  const betsHTML = r => {
    if (!r.bets.length) return `<p class="sec" style="font-size:.7059rem">No bets from your friends yet</p>`;
    return `<div class="mxbets">${r.bets
      .map(b => {
        const now = r.info.prices?.[b.selection],
          on = isPlaced(r.id, b.selection);
        return `<div class="fb">${avatar(b.who, 24)}<div class="m"><b>${esc(b.who)}</b><span>${esc(b.selection)}</span></div>
        <b class="good" style="font-size:.6471rem">${frac(b.price)}</b>${now ? `<button class="mini ${on ? 'done' : ''}" data-grp="copy" data-id="${esc(r.id)}" data-v="${esc(b.selection)}">${on ? 'Copied' : 'Copy'}</button>` : ''}</div>`;
      })
      .join('')}</div>`;
  };
  /* Sport switches along the top of the fixtures page. */
  const demoFixtures = pageFixtures;
  const chip = (grp, value, label, on) =>
    `<button class="fchip" data-grp="${grp}" data-v="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
  let guide = true;
  try {
    guide = !localStorage.getItem('prpht-guide-fixtures');
  } catch {}
  const guideHTML =
    () => `<button class="mx-scrim" data-grp="gotit" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="About this page">
    <h3>Upcoming fixtures</h3><p class="guide">See what is coming up and which friends have bet on it. Tap a fixture to make your own bet, start a group bet, or arrange a watch party in person or online. “Add an event” at the bottom puts your own plans here, with a photo if you like.</p>
    <p class="guide">The buttons at the top choose which sports you see.</p>
    <button class="outline wide" data-grp="gotit">Got it</button></div>`;
  const header =
    shut => `<div class="fxhead" data-key="head" ${shut}><button class="fxhelp" data-grp="help" aria-label="About this page">?</button>
    <img class="logo" src="../logo.svg" alt="${BRAND.name}"><div class="right">${balance()}${acctBtn()}</div></div>`;
  const addEvent = `<button class="hint" data-grp="newevent">${I.pluscirc}Add an event</button>`;
  const pageBody = shut =>
    `<div class="fchips" data-key="filters" ${shut} role="group" aria-label="Show fixtures">${sports.map(s => chip('sport', s, s, !off.has(s))).join('')}${chip('friends', '', 'Friends’ bets only', friendsOnly)}</div>` +
    (clusters().length
      ? demoFixtures().replace(/<button class="hint" data-act="custombet">[\s\S]*?<\/button>/, () => addEvent)
      : `<div class="vscroll" data-key="nofix" style="flex:1"><p class="sec" style="padding:24px 16px;text-align:center;font-size:.7647rem">${friendsOnly ? 'No friends have bets on these sports yet.' : 'No upcoming fixtures for these sports.'}</p>${addEvent}</div>`);
  // behind an open card nothing else on the page can be reached
  pageFixtures = () => {
    const card = guide && !S.expanded,
      shut = card || pageBody('').includes('mx-card') ? 'inert' : '';
    return (
      header(shut) +
      pageBody(shut).replace('id="fixscroll"', card ? 'id="fixscroll" inert' : 'id="fixscroll"') +
      (card ? guideHTML() : '')
    );
  };
  const refilter = () => {
    S.expanded = null;
    morph($('#p2'), pageFixtures());
    const f = $('#fixscroll');
    if (f) f.scrollTop = f.scrollHeight;
  };

  mapExpanded = rows => {
    const r = rows.find(p => p.id === S.expanded);
    if (!r) return '';
    const here = parties.filter(p => p.event === r.id);
    const own = here.some(p => p.own);
    const cards = here
      .map(
        p => `<div class="party">${picOf(p) ? `<img class="evpic" src="${esc(picOf(p))}" alt="">` : ''}<small>${p.own ? 'Event' : 'Watch party'} · ${esc(p.hosting ? 'yours' : p.host)}</small>${p.venue ? `<b>${esc(p.venue)}</b>` : ''}<span>${p.going.length} going</span>
      <div class="two"><button class="${p.me_going ? 'ghost' : 'solid'}" data-grp="going" data-id="${p.id}">${p.me_going ? "You're going" : "I'm in"}</button><button class="ghost" data-grp="party" data-id="${p.id}">Details</button></div></div>`,
      )
      .join('');
    return `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(r.match)}">
      <div class="mxh"><span>${esc(r.info.league)}</span><span class="bt">${esc(KICK.label(r.info.time))}</span></div><h3>${esc(r.match)}</h3>${cards}
      ${oddsHTML(r)}
      ${own ? '' : betsHTML(r)}
      ${own || here.some(p => p.hosting) ? '' : `<button class="outline wide" data-grp="organise" data-id="${esc(r.id)}">Organise watch party</button>`}
      <button class="calbtn" data-act="calendar" data-id="${esc(r.id)}">${I.cal}Add to calendar</button>
      <button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
  };
  const photoRow = (preview, target) =>
    `<label class="rw pick">${preview ? `<img class="evpic" src="${esc(preview)}" alt="">` : ''}<span style="color:var(--brand-text)">${preview ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" data-eventphoto="${target}" aria-label="Event photo"></label>`;
  function partyBody() {
    const f = partyForm;
    const field = (key, type, hint, label, max) =>
      `<div class="rw"><input type="${type}" data-gin="${key}" ${max ? `maxlength="${max}"` : ''} placeholder="${hint}" aria-label="${label}" value="${esc(f[key])}" autocomplete="off"></div>`;
    return (
      (f.event
        ? formSec('Where', field('venue', 'text', 'e.g. mine, the pub, or online', 'Where', 80))
        : formSec('Event', field('title', 'text', 'e.g. Quiz night', 'Name', 60)) +
          formSec('When', field('when', 'datetime-local', '', 'Date and time')) +
          formSec('Where', field('venue', 'text', 'Optional', 'Where', 80))) +
      formSec('Photo', photoRow(f.preview, 'new'), 'Shown on the fixtures page to the people invited.') +
      (friends().length
        ? formSec(
            'Invite',
            friends()
              .map(
                p =>
                  `<button class="rw" data-grp="pickguest" data-v="${p.id}" aria-pressed="${f.invited.has(p.id)}">${avatar(p.name, 30)}<span class="grow">${esc(p.name)}</span><span style="font-size:1.2941rem;color:${f.invited.has(p.id) ? 'var(--accent)' : 'rgba(var(--p),.25)'}">${f.invited.has(p.id) ? I.chkfill : I.circle}</span></button>`,
              )
              .join(''),
          )
        : '') +
      formSec(
        '',
        `<button class="rw cta" data-grp="makeparty" ${busy ? 'disabled' : ''}>${busy ? 'Creating…' : f.event ? 'Create watch party' : 'Create event'}</button>`,
      )
    );
  }
  const partySheet = (title, what, typed) => ({
    title,
    left: 'Cancel',
    label: title,
    discard: `Discard this ${what}?`,
    dirty: () => !!partyForm && typed(partyForm),
    body: partyBody,
  });
  SHEETS.organise = partySheet('Watch party', 'watch party', f => !!(f.venue.trim() || f.blob));
  SHEETS.newevent = partySheet('New event', 'event', f => !!(f.title.trim() || f.when || f.venue.trim() || f.blob));
  function startForm(event) {
    partyForm = {
      event,
      title: '',
      when: '',
      venue: '',
      blob: null,
      preview: '',
      path: null,
      key: crypto.randomUUID(),
      invited: new Set(friends().map(f => f.id)),
    };
    S.expanded = null;
    renderAll();
    show(event ? 'organise' : 'newevent');
  }
  async function uploadPic(blob) {
    const path = `${uid}/${crypto.randomUUID()}.jpg`;
    await API.upload(path, blob, 'event-photos');
    return path;
  }
  async function makeParty() {
    const f = partyForm,
      starts = f.event ? null : new Date(f.when);
    if (!f.event && !f.title.trim()) return fault('Give it a name');
    if (!f.event && !(starts > Date.now())) return fault('Choose a date and time in the future');
    if (f.event && !f.venue.trim()) return fault('Say where first');
    busy = true;
    renderSheet();
    let id;
    try {
      if (f.blob && !f.path) f.path = await uploadPic(f.blob);
      const friends_ = [...f.invited];
      if (f.event) {
        id = await rpc('party_create', { p_event: f.event, p_venue: f.venue, p_friends: friends_ });
        if (f.path) await rpc('party_photo', { p_id: id, p_photo: f.path });
      } else
        id = await rpc('event_create', {
          p_title: f.title,
          p_starts: starts.toISOString(),
          p_venue: f.venue,
          p_friends: friends_,
          p_photo: f.path,
          p_key: f.key,
        });
    } finally {
      busy = false;
      renderSheet();
    }
    const made = f.event ? 'Watch party created' : 'Event created';
    await update();
    redraw();
    await openParty(id);
    toast(made);
  }
  SHEETS.party = {
    title: 'Event',
    right: 'Done',
    label: 'Event',
    body: () => {
      const p = parties.find(x => x.id === partyId);
      if (!p) return '';
      return (
        formSec(
          'Details',
          kv(p.own ? 'Name' : 'Match', p.match) +
            (p.venue ? kv('Where', p.venue) : '') +
            kv('When', KICK.label(p.starts)) +
            kv('Host', p.hosting ? 'You' : p.host),
        ) +
        (p.hosting
          ? formSec('Photo', photoRow(picOf(p), p.id))
          : picOf(p)
            ? formSec('Photo', `<img class="evphoto" src="${esc(picOf(p))}" alt="">`)
            : '') +
        formSec(
          '',
          action('going', p.me_going ? "You're going. Tap to drop out" : "I'm in", p.id) + action('chat', 'Group chat'),
        ) +
        formSec(
          `Going (${p.going.length} of ${p.invited})`,
          p.going.map(n => `<div class="rw">${avatar(n, 28)}<span class="grow">${esc(n)}</span></div>`).join(''),
        ) +
        formSec(
          '',
          `<button class="rw" data-act="calendar" data-id="${esc(p.event)}"><span style="color:var(--brand-text)">Add to calendar</span></button>` +
            (p.hosting ? action('storyparty', 'Add to your story', p.id) : '') +
            (p.hosting ? action('unparty', p.own ? 'Cancel the event' : 'Cancel the watch party', '', 'destr') : ''),
        )
      );
    },
  };

  /* ---- Actions ---- */
  const bet = () => ({ p_id: +viewing });
  const money_ = async (fn, args) => {
    await rpc(fn, args);
    await refresh();
    await reload();
  };
  const chatArgs = () => ({
    p_sweep: chat.kind === 'sweep' ? +chat.id : null,
    p_party: chat.kind === 'party' ? +chat.id : null,
  });
  const actions = {
    sport: v => {
      off.has(v) ? off.delete(v) : off.add(v);
      try {
        localStorage.setItem('prpht-sports-off', JSON.stringify([...off]));
      } catch {}
      refilter();
    },
    friends: () => {
      friendsOnly = !friendsOnly;
      refilter();
    },
    gotit: () => {
      guide = false;
      try {
        localStorage.setItem('prpht-guide-fixtures', '1');
      } catch {}
      morph($('#p2'), pageFixtures());
    },
    help: () => {
      guide = true;
      S.expanded = null;
      morph($('#p2'), pageFixtures());
    },
    sweepon: (v, id) => {
      S.expanded = null;
      renderAll();
      openSheet('newbet');
      S.newBet.eventId = id;
      renderSheet();
    },
    copy: (v, id) => {
      const price = fixtures.find(f => f.id === id)?.prices[v];
      if (price && !isPlaced(id, v)) placeBet(id, { name: v, odds: price });
      if (isPlaced(id, v)) toast('Added to your bet slip');
    },
    hide: async () => {
      await rpc('set_hide_bets', { p_hide: !hideBets });
      await update();
      renderSheet();
    },
    open: (v, id) => openSweep(id),
    party: (v, id) => openParty(id),
    join: async v => {
      await money_('sweep_join', { ...bet(), p_pick: v || null });
      toast(`You're in · ${view(viewing).pick}`);
    },
    propose: async v => {
      if (
        await ask({ title: `Propose “${v}”?`, text: 'The others then agree or dispute it.', action: 'Propose result' })
      )
        await money_('sweep_propose', { ...bet(), p_answer: v });
    },
    agree: () => money_('sweep_vote', { ...bet(), p_agree: true }),
    dispute: async () => {
      if (
        await ask({
          title: 'Dispute this result?',
          text: 'If enough people do, every £1 is returned.',
          action: 'Dispute',
          destructive: true,
        })
      )
        await money_('sweep_vote', { ...bet(), p_agree: false });
    },
    cancel: async () => {
      if (
        await ask({
          title: 'Call off this group bet?',
          text: 'Everyone gets their £1 back.',
          action: 'Call it off',
          cancel: 'Keep it',
          destructive: true,
        })
      )
        await money_('sweep_cancel', bet());
    },
    ask: async v => {
      await rpc('sweep_invite', { ...bet(), p_friend: v });
      toast('Invite sent');
    },
    chat: () => {
      chat = S.sheet.type === 'party' ? { kind: 'party', id: partyId } : { kind: 'sweep', id: viewing };
      draft = '';
      openSheet('chat');
    },
    say: async () => {
      const text = draft.trim();
      if (!text) return;
      draft = '';
      const box = $('[data-gin=chat]');
      if (box) box.value = '';
      const place = chatPlace(),
        args = chatArgs(),
        here = () => S.sheet?.type === 'chat' && chatPlace() === place;
      Outbox.add(place, text, chatMessages(), {
        send: key => rpc('group_say', { ...args, p_body: text, p_key: key }),
        reload: async () => {
          if (here()) await refreshChat();
        },
        draw: () => {
          if (here()) renderSheet();
        },
        oops: say,
      });
    },
    more: async v => {
      const m = chatMessages().find(x => String(x.id) === v);
      if (m && (await messageMenu(m.body, m.mine))) await actions[m.mine ? 'unsay' : 'report'](v);
    },
    unsay: async v => {
      if (
        await ask({ title: 'Delete this message?', text: 'It goes for everyone.', action: 'Delete', destructive: true })
      ) {
        await rpc('group_unsay', { p_message: +v });
        await refreshChat();
      }
    },
    report: async v => {
      const why = await ask(REPORT);
      if (why) {
        await rpc('group_report', { p_message: +v, p_reason: why });
        toast('Reported');
      }
    },
    organise: (v, id) => startForm(id),
    newevent: () => startForm(null),
    pickguest: v => {
      partyForm.invited.has(v) ? partyForm.invited.delete(v) : partyForm.invited.add(v);
      renderSheet();
    },
    makeparty: () => makeParty(),
    going: async (v, id) => {
      const p = parties.find(x => x.id === +(id || v));
      await rpc('party_rsvp', { p_id: p.id, p_going: !p.me_going });
      await update();
      if (S.sheet?.type === 'party') await loadParty(p.id);
      redraw();
    },
    unparty: async () => {
      const own = parties.find(p => p.id === partyId)?.own;
      if (
        !(await ask({
          title: own ? 'Cancel this event?' : 'Cancel this watch party?',
          action: own ? 'Cancel the event' : 'Cancel the party',
          cancel: 'Keep it',
          destructive: true,
        }))
      )
        return;
      await rpc('party_cancel', { p_id: partyId });
      closeSheet();
      partyId = null;
      await update();
      redraw();
    },
  };
  async function refreshChat() {
    if (chat.kind === 'sweep') await loadSweep(chat.id);
    else await loadParty(chat.id);
    renderSheet();
  }

  const running = new Set(); // a double tap must not send twice
  const stories = useStories({
    actions,
    friends: () => friends(),
    fixtures: () => fixtures,
    friendBets: () => friendBets,
    parties: () => parties,
    views: () => views,
    uid: () => uid,
    openSweep,
    openParty,
  });
  storiesHTML = stories.html;
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-grp]');
    if (!t || t.disabled) return;
    const name = t.dataset.grp;
    if (running.has(name)) return;
    running.add(name);
    try {
      await actions[name](t.dataset.v, t.dataset.id);
    } catch (err) {
      say(err);
    }
    running.delete(name);
  });
  document.addEventListener('input', e => {
    const k = e.target.dataset.gin;
    if (k === 'chat') draft = e.target.value;
    if (partyForm && ['title', 'when', 'venue'].includes(k)) partyForm[k] = e.target.value;
    if (['eventId', 'pick'].includes(e.target.dataset.in) && S.newBet) renderSheet();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches?.('[data-gin=chat]')) {
      e.preventDefault();
      $('[data-grp=say]')?.click();
    }
  });
  document.addEventListener('change', async e => {
    const target = e.target.dataset.eventphoto,
      file = target && e.target.files[0];
    if (!file) return;
    try {
      const blob = await squarePhoto(file).catch(() => {
        throw new Error('That photo could not be read');
      });
      if (target === 'new') {
        Object.assign(partyForm, { blob, path: null, preview: URL.createObjectURL(blob) });
        renderSheet();
      } else {
        await rpc('party_photo', { p_id: +target, p_photo: await uploadPic(blob) });
        await update();
        await loadParty(+target);
        redraw();
        toast('Photo saved');
      }
    } catch (err) {
      say(err);
    }
  });
  document.addEventListener('change', e => {
    if (e.target.matches('[data-video]') && e.target.files[0] && S.newBet) {
      S.newBet.file = e.target.files[0];
      S.newBet.path = null;
    }
  });

  /* Arriving from a WhatsApp or text link */
  async function followLink() {
    let code;
    try {
      code = localStorage.getItem('prpht-join');
    } catch {}
    if (!code) return;
    try {
      const id = await rpc('sweep_open', { p_code: code });
      await openSweep(id);
      redraw();
    } catch (e) {
      if (e instanceof TypeError) return;
      say(e);
    }
    try {
      localStorage.removeItem('prpht-join');
    } catch {}
  }

  useServerGroups = (rpc_, get_, refresh_) => {
    rpc = rpc_;
    get = get_;
    refresh = refresh_;
    S.sweeps = [];
    S.parties = {};
    for (const k in PHOTOS) delete PHOTOS[k]; // the demo's faces; real ones follow, and anyone without one gets an initial
    let ticks = 0;
    setInterval(async () => {
      if (document.hidden || busy) return;
      ticks++;
      try {
        const type = S.sheet?.type;
        if (type === 'chat') await refreshChat();
        else if (type === 'sweep') {
          await loadSweep(viewing);
          renderSheet();
        } else if (ticks % 4 === 0) {
          await update();
          if (type === 'party') await loadParty(partyId);
          if (!type) redraw();
        }
      } catch {}
    }, 4000);
    return {
      friendBets: () => friendBets,
      catchUp: async () => {
        await Promise.all([loadFixtures(), update()]);
        redraw();
      },
      async start() {
        uid = await API.userId();
        ACCOUNT.push(() =>
          formSec(
            'Friends',
            `<div class="rw"><div class="grow">Show friends my bets<small>On their fixtures page, without the stake</small></div><button class="switch" role="switch" aria-checked="${!hideBets}" data-grp="hide" aria-label="Show friends my bets"></button></div>`,
          ),
        );
        await loadFixtures();
        await update().catch(say);
        redraw();
        renderAll();
        await followLink();
      },
    };
  };
})();
