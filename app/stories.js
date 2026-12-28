/* Stories: text, photos, bets, watch parties and group bets, seen by friends for 24 hours.
   A friend's open bets show in their story too. */
function useStories(ctx) {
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
    `<span class="stb"><button data-grp="story" data-v="${esc(who)}" aria-label="${esc(label)}"><span class="ring ${ring}">${face}</span></button>${extra}<small>${esc(label)}</small></span>`;
  const html = () => {
    const mine = slides('me').length;
    const list = [...ctx.friends()].sort((a, b) => rank(b.id) - rank(a.id));
    return `<div class="stories" data-key="stories">${bubble(
      'me',
      mine ? avatar('You', 54) : `<span class="stplus">${I.plus}</span>`,
      'Your story',
      mine ? 'old' : '',
      mine ? `<button class="stadd" data-grp="newstory" aria-label="Add to your story">${I.plus}</button>` : '',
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
    renderFriends();
  }
  const fixture = id => ctx.fixtures().find(f => f.id === id);
  const when = s => s.starts || fixture(s.event)?.time;
  function body(s) {
    const f = fixture(s.event),
      match = s.match || f?.match || '';
    const kicker = text => `<small>${esc(text)}</small>`,
      words = s.body ? `<p>${esc(s.body)}</p>` : '';
    if (s.kind === 'text') return `<h3 class="big">${esc(s.body)}</h3>`;
    if (s.kind === 'photo')
      return `${urls.get(s.photo) ? `<img class="stphoto" src="${esc(urls.get(s.photo))}" alt="${esc(s.body || `Photo from ${s.name}`)}">` : '<div class="stphoto stwait" role="img" aria-label="Loading photo"></div>'}${words}`;
    if (s.kind === 'bet')
      return `${kicker(`${f?.league ? f.league + ' · ' : ''}${KICK.label(when(s))}`)}<h3>${esc(match)}</h3><p>backs <b>${esc(s.selection)}</b></p><span class="stodds">${frac(Number(s.price))}</span>${words}`;
    if (s.kind === 'party')
      return `${kicker('Watch party')}<h3>${esc(match)}</h3><p><b>${esc(s.venue)}</b><br>${esc(KICK.label(when(s)))}</p>${words}`;
    return `${kicker('Group bet · £1')}<h3>${esc(s.question)}</h3>${words}`;
  }
  function foot(s) {
    const go = (grp, label) => `<button class="go" data-grp="${grp}">${label}</button>`;
    if (s.mine) return `<button class="quiet" data-grp="storydelete">Delete</button>${go('newstory', 'Add another')}`;
    let main = '';
    if (s.kind === 'bet') {
      const price = fixture(s.event)?.prices[s.selection];
      if (price) main = go('storycopy', isPlaced(s.event, s.selection) ? 'On your slip' : `Copy at ${frac(price)}`);
    }
    if (s.kind === 'party' && new Date(s.starts) > Date.now())
      main = (s.going ? '' : go('storyin', "I'm in")) + go('storysee', 'Details');
    if (s.kind === 'sweep') main = go('storysee', 'See the bet');
    return (s.id ? `<button class="quiet" data-grp="storyreport">Report</button>` : '') + main;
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
      <div class="sthead">${avatar(name, 32)}<b>${esc(name)}</b>${run ? `<button data-grp="pausestory" aria-label="Pause">${PAUSE}</button>` : ''}<button data-grp="closestory" aria-label="Close">${I.x}</button></div>
      <button class="sttap l" data-grp="prevstory" aria-label="Previous"></button><button class="sttap r" data-grp="nextstory" aria-label="Next"></button>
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
    const b = $('[data-grp=pausestory]', layer);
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
  const myParties = () => ctx.parties().filter(p => p.hosting && new Date(p.starts) > Date.now());
  const mySweeps = () => ctx.views().filter(v => v.joined && !v.closed && v.status === 'open');
  const picker = (label, name, value, options) =>
    `<label class="rw pick"><span>${label}</span><span class="grow"></span><span class="val">${esc(options.find(o => String(o[0]) === String(value))?.[1] || '')}</span>${I.updown}<select data-story="${name}" aria-label="${label}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const none = text => `<div class="rw ter" style="font-size:.7647rem">${text}</div>`;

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
        ? `<img src="${d.preview}" alt="The photo you chose" style="display:block;width:100%;max-height:260px;object-fit:contain;background:#000"><button class="rw" data-grp="storynophoto"><span style="color:var(--brand-text)">Choose another</span></button>`
        : `<label class="rw pick"><span style="color:var(--brand-text)">Choose a photo</span><input type="file" accept="image/*" data-story="file" aria-label="Choose a photo"></label>`;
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
      `<div class="stkinds" role="group" aria-label="Kind of story">${KINDS.map(([k, label]) => `<button class="fchip" data-grp="storykind" data-v="${k}" aria-pressed="${d.kind === k}">${label}</button>`).join('')}</div>` +
      (what ? formSec('', what) : '') +
      formSec(
        d.kind === 'text' ? 'Say something' : 'Caption',
        `<div class="rw"><textarea data-story="body" maxlength="300" rows="3" placeholder="${d.kind === 'text' ? 'What is happening?' : 'Optional'}" aria-label="Words">${esc(d.body)}</textarea></div>`,
        'Your friends see it for 24 hours.',
      ) +
      formSec(
        '',
        `<button class="rw cta" data-grp="storypost" ${busy ? 'disabled' : ''}>${busy ? 'Posting…' : 'Post to your story'}</button>`,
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
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise((ok, no) =>
      canvas.toBlob(b => (b ? ok(b) : no(new Error('That photo could not be read'))), 'image/jpeg', 0.85),
    );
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
      renderFriends();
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
    try {
      const blob = await shrink(e.target.files[0]);
      Object.assign(draft, { blob, path: null, preview: URL.createObjectURL(blob) });
      renderSheet();
    } catch {
      fault('That photo could not be read');
    }
  });

  // "Send" on a bet card adds it to your story, ready to post
  shareBet = data => {
    const f = fixture(data.matchId);
    if (!f) return toast('Only fixtures with live odds can be shared');
    compose({ kind: 'bet', event: f.id, selection: data.selection });
  };

  Object.assign(ctx.actions, {
    story: who => {
      if (who === 'me' && !slides('me').length) return compose();
      if (who !== 'me' && !slides(who).length) return openThread(who);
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

  const style = document.createElement('style');
  style.textContent = `.stories{display:flex;gap:12px;overflow-x:auto;padding:4px 14px 10px;flex:none;scrollbar-width:none}
    .stb{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;width:64px;flex:none}
    .stb small{font-size:.6471rem;max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .stb button{display:block}.stb .ring{position:relative;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;border:2px solid transparent}
    /* the ring is drawn behind, so any face, round or framed, sits in the middle untouched */
    .stb .ring.new{border:0;background:conic-gradient(var(--accent-fixed),#FF2E7E,#FDB927,var(--accent-fixed))}
    .stb .ring.new::before{content:'';position:absolute;inset:2.5px;border-radius:50%;background:var(--sys-bg)}
    .stb .ring>*{position:relative}
    .stb .ring.old{border-color:var(--sep)}
    .stplus{display:grid;place-items:center;width:54px;height:54px;border-radius:50%;background:var(--accent-fixed);color:#000;font-size:1.2941rem}
    .stadd{position:absolute;right:-2px;top:40px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--accent-fixed);color:#000;border:2px solid var(--sys-bg);font-size:.7647rem}
    .stkinds{display:flex;flex-wrap:wrap;gap:6px;padding:8px 16px}
    .sheet textarea{width:100%;background:none;border:0;color:inherit;font:inherit;resize:none;outline-offset:2px}
    .story{position:absolute;inset:0;z-index:60;display:flex;flex-direction:column;background:#16180f;color:#fff;padding:calc(var(--safe-top) + 6px) 14px calc(var(--safe-bot) + 14px)}
    .story[hidden]{display:none}
    .stbars{display:flex;gap:4px}.stbars i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}
    .stbars b{display:block;height:100%;width:0;background:#fff}.stbars .done b{width:100%}.stbars .run b{animation:stfill 6s linear forwards}
    .story.paused .run b{animation-play-state:paused}.sttap{touch-action:none;-webkit-touch-callout:none;user-select:none}
    @keyframes stfill{to{width:100%}}
    .sthead{display:flex;align-items:center;gap:8px;padding-top:10px;position:relative;z-index:2}
    .sthead b{margin-right:auto}.sthead button{display:grid;place-items:center;min-width:44px;min-height:44px;font-size:1.1765rem;color:#fff}
    .sttap{position:absolute;top:120px;bottom:120px}.sttap.l{left:0;width:35%}.sttap.r{right:0;width:65%}
    .stcard{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;text-align:center;gap:8px;pointer-events:none;overflow-wrap:anywhere}
    .stcard small{opacity:.7;font-size:.7059rem}.stcard h3{font-size:1.5294rem;font-weight:900;line-height:1.2}.stcard h3.big{font-size:min(1.7647rem,41px)}
    .stcard p{font-size:.9412rem}.stodds{font-size:min(3.7647rem,86px);font-weight:900;color:var(--accent-fixed)}
    .stwait{width:100%;aspect-ratio:3/4;background:rgba(255,255,255,.08)}
    .stphoto{min-height:0;max-height:100%;max-width:100%;object-fit:contain;border-radius:12px;margin:0 auto}
    .stfoot{position:relative;z-index:2;min-height:48px;display:flex;gap:8px;align-items:center}
    .stfoot button{min-height:48px;border-radius:12px;font-weight:900;padding:0 14px}
    .stfoot .go{flex:1;background:var(--accent-fixed);color:#000}
    .stfoot .quiet{color:#fff;opacity:.8;margin-right:auto}`;
  document.head.appendChild(style);

  return { load, html };
}
