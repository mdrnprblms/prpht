/* Stories: text, photos, bets, watch parties and group bets, seen by friends for 24 hours.
   A friend's open bets show in their story too. */
import { FLAT, STAKE } from './rules.js';
import { API } from './api.js';
import { HOOKS } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, I, KICK, esc, frac, openPhoto, photoBlob, svg, takeFile } from './helpers.js';
import { REPORT, ask, fault, toast } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { SHEETS, closeSheet, formSec, openSheet, renderSheet } from './sheets.js';
import { cap } from './games.js';

export function useStories(ctx) {
  let rpc,
    posted = [],
    draft = null,
    story = null,
    timer = null,
    left = 0,
    since = 0,
    paused = false,
    busy = false,
    seen = new Set();
  try {
    seen = new Set(JSON.parse(localStorage.getItem('prpht-seen') || '[]'));
  } catch {}
  const urls = new Map(); // photo path -> signed address

  async function load(rpc_) {
    rpc = rpc_;
    posted = await rpc('stories_feed').catch(() => posted);
  }

  const take = list => (posted = list);

  /* ---- Who has what ---- */
  const key = s => (s.id ? `s${s.id}` : `${s.name}|${s.event}|${s.selection}`);
  const slides = who => {
    if (who === 'me') return posted.filter(s => s.mine);
    const theirs = posted.filter(s => !s.mine && s.author === who);
    const name = ctx.friends().find(f => f.id === who)?.name;
    const bets = ctx
      .friendBets()
      .filter(
        b =>
          b.name === name &&
          ctx.fixtures().some(f => f.id === b.event) &&
          !theirs.some(s => s.kind === 'bet' && s.event === b.event && s.selection === b.selection),
      )
      .map(b => ({ kind: 'bet', author: who, name, event: b.event, selection: b.selection, price: b.price }));
    return [...theirs, ...bets];
  };
  const rank = who => {
    const list = slides(who);
    return list.some(s => !seen.has(key(s))) ? 2 : list.length ? 1 : 0;
  };

  /* ---- The row of bubbles ---- */
  const bubble = (who, face, label, ring, extra = '') =>
    `<span class="stb"><button data-act="group.story" data-v="${esc(who)}" aria-label="${esc(label)}"><span class="ring ${ring}">${face}</span></button>${extra}<small>${esc(label)}</small></span>`;
  const html = () => {
    const mine = slides('me').length;
    const list = [...ctx.friends()].sort((a, b) => rank(b.id) - rank(a.id));
    return `<div class="stories" data-key="stories">${bubble(
      'me',
      mine ? avatar('You', 54) : `<span class="stplus">${I.plus}</span>`,
      'Your story',
      mine ? 'old' : '',
      mine ? `<button class="stadd" data-act="group.newstory" aria-label="Add to your story">${I.plus}</button>` : '',
    )}${list.map(f => bubble(f.id, avatar(f.name, 54), f.name, ['', 'old', 'new'][rank(f.id)])).join('')}</div>`;
  };

  /* ---- Viewing ---- */
  const PAUSE = svg('<path d="M8.500 5v14M15.500 5v14"/>', 3),
    PLAY = svg('<path d="M8 5l11 7-11 7z"/>');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div');
  layer.className = 'story';
  layer.hidden = true;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  $('.device').appendChild(layer);

  function close() {
    clearTimeout(timer);
    story = null;
    layer.hidden = true;
    layer.textContent = '';
    HOOKS.renderFriends();
  }
  const fixture = id => ctx.fixtures().find(f => f.id === id);
  const when = s => s.starts || fixture(s.event)?.time;
  const legList = legs =>
    `<ul class="stlegs">${legs.map(l => `<li><span>${esc(l.selection === 'Draw' ? `Draw: ${l.match}` : l.selection)}</span><b>${frac(Number(l.price))}</b></li>`).join('')}</ul>
    <b class="sttotal">${FLAT} returns £${Math.round(legs.reduce((a, l) => a * l.price, STAKE)).toLocaleString('en-GB')}</b>`;
  /* The accumulator at today's prices, or null once any match in it has closed. */
  const openLegs = s => {
    const legs = s.legs.map(l => ({
      event: l.event,
      selection: l.selection,
      price: fixture(l.event)?.prices[l.selection],
    }));
    return legs.every(l => l.price) ? legs : null;
  };
  function body(s) {
    const f = fixture(s.event),
      match = s.match || f?.match || '';
    const kicker = text => `<small>${esc(text)}</small>`,
      words = s.body ? `<p>${esc(s.body)}</p>` : '';
    if (s.kind === 'text') return `<h3 class="big">${esc(s.body)}</h3>`;
    if (s.kind === 'acca')
      return `${kicker(`${s.legs.length}-fold`)}<h3>${esc(s.title)}</h3>${legList(s.legs)}${words}`;
    if (s.kind === 'photo')
      return `${urls.get(s.photo) ? `<img class="stphoto" src="${esc(urls.get(s.photo))}" alt="${esc(s.body || `Photo from ${s.name}`)}">` : '<div class="stphoto stwait" role="img" aria-label="Loading photo"></div>'}${words}`;
    if (s.kind === 'bet')
      return `${kicker(`${f?.league ? f.league + ' · ' : ''}${KICK.label(when(s))}`)}<h3>${esc(match)}</h3><p>backs <b>${esc(s.selection)}</b></p><span class="stodds">${frac(Number(s.price))}</span>${words}`;
    if (s.kind === 'party')
      return `${kicker(s.own ? 'Event' : 'Watch party')}<h3>${esc(match)}</h3><p><b>${esc(s.venue)}</b><br>${esc(KICK.label(when(s)))}</p>${words}`;
    return `${kicker(`Group bet · ${FLAT}`)}<h3>${esc(s.question)}</h3>${words}`;
  }
  function foot(s) {
    const go = (grp, label) => `<button class="go" data-act="group.${grp}">${label}</button>`;
    if (s.mine)
      return `<button class="quiet" data-act="group.storydelete">Delete</button>${go('newstory', 'Add another')}`;
    let main = '';
    if (s.kind === 'bet') {
      const price = fixture(s.event)?.prices[s.selection];
      if (price) main = go('storycopy', isPlaced(s.event, s.selection) ? 'On your slip' : `Copy at ${frac(price)}`);
    }
    if (s.kind === 'party' && +new Date(s.starts) > Date.now())
      main = (s.going ? '' : go('storyin', "I'm in")) + go('storysee', 'Details');
    if (s.kind === 'sweep') main = go('storysee', 'See the bet');
    if (s.kind === 'acca' && openLegs(s))
      main = go('storyacca', s.legs.every(l => isPlaced(l.event, l.selection)) ? 'On your slip' : 'Add to bet slip');
    return (s.id ? `<button class="quiet" data-act="group.storyreport">Report</button>` : '') + main;
  }
  const photo = async path => {
    if (!urls.has(path)) urls.set(path, await API.signed(path, 'stories'));
    return urls.get(path);
  };
  function show(i) {
    clearTimeout(timer);
    const list = story ? slides(story.who) : [];
    if (i >= list.length || !list.length) return close();
    story.i = Math.max(0, i);
    const s = list[story.i],
      name = s.mine ? 'You' : s.name;
    seen.add(key(s));
    try {
      localStorage.setItem('prpht-seen', JSON.stringify([...seen].slice(-300)));
    } catch {}
    if (s.kind === 'photo' && !urls.has(s.photo))
      photo(s.photo)
        .then(() => {
          if (story && slides(story.who)[story.i]?.photo === s.photo) show(story.i);
        })
        .catch(() => {});
    const next = list[story.i + 1]; // the next photo is fetched before it is reached
    if (next?.kind === 'photo')
      photo(next.photo)
        .then(u => {
          new Image().src = u;
        })
        .catch(() => {});
    const run = !still.matches && !(s.kind === 'photo' && !urls.get(s.photo));
    layer.setAttribute('aria-label', `${name === 'You' ? 'Your' : name + '’s'} story`);
    layer.innerHTML = `<div class="stbars">${list.map((_, k) => `<i class="${k < story.i ? 'done' : k === story.i ? (run ? 'run' : 'done') : ''}"><b></b></i>`).join('')}</div>
      <div class="sthead">${avatar(name, 32)}<b>${esc(name)}</b>${run ? `<button data-act="group.pausestory" aria-label="Pause">${PAUSE}</button>` : ''}<button data-act="group.closestory" aria-label="Close">${I.x}</button></div>
      <button class="sttap l" data-act="group.prevstory" aria-label="Previous"></button><button class="sttap r" data-act="group.nextstory" aria-label="Next"></button>
      <div class="stcard">${body(s)}</div><div class="stfoot">${foot(s)}</div>`;
    paused = false;
    layer.classList.remove('paused');
    left = 6000;
    if (run) play();
  }
  /* Six seconds each, unless paused with the button or by holding a finger down. */
  function play() {
    since = Date.now();
    clearTimeout(timer);
    timer = setTimeout(() => show(story.i + 1), left);
  }
  function pause(on) {
    if (!story || on === paused || !$('.stbars .run', layer)) return;
    paused = on;
    layer.classList.toggle('paused', on);
    if (on) {
      clearTimeout(timer);
      left = Math.max(300, left - (Date.now() - since));
    } else play();
    const b = $('[data-act="group.pausestory"]', layer);
    if (b) {
      b.innerHTML = on ? PLAY : PAUSE;
      b.setAttribute('aria-label', on ? 'Play' : 'Pause');
    }
  }
  let hold = 0,
    heldLong = false;
  layer.addEventListener('pointerdown', e => {
    heldLong = false;
    if (!e.target.closest('.sttap') || paused) return;
    pause(true);
    hold = Date.now();
  });
  const release = () => {
    if (!hold) return;
    heldLong = Date.now() - hold > 300;
    hold = 0;
    pause(false);
  };
  layer.addEventListener('pointerup', release);
  layer.addEventListener('pointercancel', release);
  layer.addEventListener('click', e => {
    if (heldLong && e.target.closest('.sttap')) {
      e.stopPropagation();
      heldLong = false;
    }
  });
  layer.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(true);
  });
  const current = () => slides(story.who)[story.i];
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && story) close();
  });

  /* ---- Posting ---- */
  const KINDS = [
    ['text', 'Text'],
    ['photo', 'Photo'],
    ['bet', 'Bet'],
    ['party', 'Party'],
    ['sweep', 'Group bet'],
  ];
  const myParties = () => ctx.parties().filter(p => p.hosting && +new Date(p.starts) > Date.now());
  const mySweeps = () => ctx.views().filter(v => v.joined && !v.closed && v.status === 'open');
  const picker = (label, name, value, options) =>
    `<label class="rw pick"><span>${label}</span><span class="grow"></span><span class="val">${esc(options.find(o => String(o[0]) === String(value))?.[1] || '')}</span>${I.updown}<select data-story="${name}" aria-label="${label}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const none = text => `<div class="t13 rw ter">${text}</div>`;

  function compose(start = {}) {
    if (story) close();
    draft = { kind: 'text', body: '', key: crypto.randomUUID(), ...start };
    openSheet('story');
  }
  function sheetBody() {
    const d = draft;
    if (!d) return '';
    let what = '';
    if (d.kind === 'photo')
      what = d.preview
        ? `<img class="clip tall" src="${d.preview}" alt="The photo you chose"><button class="rw" data-act="group.storynophoto"><span class="c-brand">Choose another</span></button>`
        : `<label class="rw pick"><span class="c-brand">Choose a photo</span><input type="file" accept="image/*" data-story="file" aria-label="Choose a photo"></label>`;
    if (d.kind === 'bet') {
      const list = ctx.fixtures().filter(f => Object.keys(f.prices).length);
      if (!list.some(f => f.id === d.event)) d.event = list[0]?.id;
      const f = list.find(x => x.id === d.event);
      if (f && !(d.selection in f.prices)) d.selection = Object.keys(f.prices)[0];
      what = f
        ? picker(
            'Event',
            'event',
            d.event,
            list.map(x => [x.id, x.match]),
          ) +
          picker(
            'Pick',
            'selection',
            d.selection,
            Object.entries(f.prices).map(([n, p]) => [n, `${n} · ${frac(p)}`]),
          )
        : none('No fixtures open for betting.');
    }
    if (d.kind === 'party') {
      const list = myParties();
      if (!list.some(p => p.id === +d.party)) d.party = list[0]?.id;
      what = list.length
        ? picker(
            'Watch party',
            'party',
            d.party,
            list.map(p => [p.id, `${p.match} at ${p.venue}`]),
          )
        : none('Organise a watch party from the fixtures page first.');
    }
    if (d.kind === 'acca') what = `<div class="rw stacca"><b>${esc(d.title)}</b>${legList(d.legs)}</div>`;
    if (d.kind === 'sweep') {
      const list = mySweeps();
      if (!list.some(v => String(v.id) === String(d.sweep))) d.sweep = list[0]?.id;
      what = list.length
        ? picker(
            'Group bet',
            'sweep',
            d.sweep,
            list.map(v => [v.id, v.name]),
          )
        : none('Join or start a group bet first.');
    }
    return (
      `<div class="stkinds" role="group" aria-label="Kind of story">${[...KINDS, ...(d.legs ? [['acca', 'Long shot']] : [])].map(([k, label]) => `<button class="fchip" data-act="group.storykind" data-v="${k}" aria-pressed="${d.kind === k}">${label}</button>`).join('')}</div>` +
      (what ? formSec('', what) : '') +
      formSec(
        d.kind === 'text' ? 'Say something' : 'Caption',
        `<div class="rw"><textarea data-story="body" maxlength="300" rows="3" placeholder="${d.kind === 'text' ? 'What is happening?' : 'Optional'}" aria-label="Words">${esc(d.body)}</textarea></div>`,
        'Your friends see it for 24 hours.',
      ) +
      formSec(
        '',
        `<button class="rw cta" data-act="group.storypost" ${busy ? 'disabled' : ''}>${busy ? 'Posting…' : 'Post to your story'}</button>`,
      )
    );
  }
  SHEETS.story = {
    title: 'Add to story',
    left: 'Cancel',
    label: 'Add to story',
    body: sheetBody,
    discard: 'Discard this story?',
    dirty: () => !!draft && !!(draft.body.trim() || draft.blob),
  };

  /* Redrawing a photo makes it small enough to send and drops where it was taken. */
  async function shrink(file) {
    const image = await openPhoto(file);
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return photoBlob(canvas);
  }

  async function post() {
    const d = draft;
    if (!d || busy) return;
    if (d.kind === 'text' && !d.body.trim()) return fault('Write something first');
    if (d.kind === 'photo' && !d.blob) return fault('Choose a photo');
    if ((d.kind === 'bet' && !d.event) || (d.kind === 'party' && !d.party) || (d.kind === 'sweep' && !d.sweep))
      return fault('Nothing to share yet');
    busy = true;
    renderSheet();
    try {
      if (d.kind === 'photo' && !d.path) {
        const path = `${ctx.uid()}/${crypto.randomUUID()}.jpg`;
        await API.upload(path, d.blob, 'stories');
        d.path = path;
      }
      if (d.kind === 'acca')
        await rpc('story_post_acca', {
          p_title: d.title,
          p_legs: d.legs.map(({ event, selection }) => ({ event, selection })),
          p_body: d.body,
          p_key: d.key,
        });
      else
        await rpc('story_post', {
          p_kind: d.kind,
          p_body: d.body,
          p_photo: d.kind === 'photo' ? d.path : null,
          p_event: d.kind === 'bet' ? d.event : null,
          p_selection: d.kind === 'bet' ? d.selection : null,
          p_party: d.kind === 'party' ? +d.party : null,
          p_sweep: d.kind === 'sweep' ? +d.sweep : null,
          p_key: d.key,
        });
      draft = null;
      await load(rpc);
      closeSheet();
      HOOKS.renderFriends();
      toast('Added to your story');
    } catch (e) {
      busy = false;
      return fault(cap(e.message));
    }
    busy = false;
  }

  document.addEventListener('input', e => {
    const k = e.target.dataset.story;
    if (!k || !draft || k === 'file') return;
    draft[k] = e.target.value;
    if (k !== 'body') {
      draft.key = crypto.randomUUID();
      renderSheet();
    }
  });
  document.addEventListener('change', async e => {
    if (e.target.dataset.story !== 'file' || !draft || !e.target.files[0]) return;
    S.fault = '';
    try {
      const blob = await shrink(takeFile(e.target));
      Object.assign(draft, { blob, path: null, preview: URL.createObjectURL(blob) });
      renderSheet();
    } catch (err) {
      fault(err.message);
    }
  });

  // "Send" on a bet card adds it to your story, ready to post
  HOOKS.shareBet = data => {
    if (data.acca) return compose({ kind: 'acca', ...data.acca });
    const f = fixture(data.matchId);
    if (!f) return toast('Only fixtures with live odds can be shared');
    compose({ kind: 'bet', event: f.id, selection: data.selection });
  };

  Object.assign(ctx.actions, {
    story: who => {
      if (who === 'me' && !slides('me').length) return compose();
      if (who !== 'me' && !slides(who).length) return HOOKS.openThread(who);
      story = { who };
      layer.hidden = false;
      const first = slides(who).findIndex(s => !seen.has(key(s)));
      show(Math.max(0, first));
    },
    newstory: () => compose(),
    storyparty: v => compose({ kind: 'party', party: +v }),
    storysweep: v => compose({ kind: 'sweep', sweep: v }),
    storykind: v => {
      Object.assign(draft, { kind: v, key: crypto.randomUUID() });
      renderSheet();
    },
    storynophoto: () => {
      Object.assign(draft, { blob: null, path: null, preview: null });
      renderSheet();
    },
    storypost: post,
    closestory: close,
    pausestory: () => pause(!paused),
    nextstory: () => show(story.i + 1),
    prevstory: () => show(story.i - 1),
    storycopy: () => {
      const s = current();
      ctx.actions.copy(s.selection, s.event);
      show(story.i);
    },
    storyacca: () => {
      const s = current();
      for (const l of openLegs(s) || []) if (!isPlaced(l.event, l.selection)) ctx.actions.copy(l.selection, l.event);
      show(story.i);
    },
    storyin: async () => {
      const s = current();
      clearTimeout(timer);
      await rpc('story_open', { p_id: s.id });
      await rpc('party_rsvp', { p_id: s.party, p_going: true });
      await load(rpc);
      toast("You're in");
      show(story.i);
    },
    storysee: async () => {
      const s = current();
      clearTimeout(timer);
      await rpc('story_open', { p_id: s.id });
      close();
      await (s.kind === 'party' ? ctx.openParty(s.party) : ctx.openSweep(s.sweep));
    },
    storydelete: async () => {
      const s = current();
      clearTimeout(timer);
      if (!(await ask({ title: 'Delete this story?', action: 'Delete', destructive: true }))) return show(story.i);
      await rpc('story_delete', { p_id: s.id });
      await load(rpc);
      show(story.i);
    },
    storyreport: async () => {
      const s = current();
      clearTimeout(timer);
      const why = await ask(REPORT);
      if (!why) return show(story.i);
      await rpc('story_report', { p_id: s.id, p_reason: why });
      await load(rpc);
      toast('Reported');
      show(story.i);
    },
  });

  return { load, take, html };
}
