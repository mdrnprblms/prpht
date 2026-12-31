/* Beta only: profile pages. A board of the bets someone chose to show, as photos with the bets on them or as cards, and
   making one of those. Friends see them. The bets are drawn from how they stand now, so an open one becomes a win or a loss. */
import { pounds } from './rules.js';
import { API } from './api.js';
import { HOOKS, addActions } from './hooks.js';
import { S, isPlaced } from './state.js';
import { $, $$, I, esc, openPhoto, takeFile } from './helpers.js';
import { REPORT, ask, fault, toast } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { morph } from './pager.js';
import { SHEETS, closeSheet, formSec, openSheet, renderSheet } from './sheets.js';
import { PIC, artFonts, betOdds, betResult, betSaid, betTitle, drawBubble, legName } from './bet-art.js';
import { cardParts, day, openShare, paintCard, plainWords } from './share.js';
import { Groups } from './server-groups.js';
import { Social } from './server-social.js';

/** @typedef {import('./bet-art.js').PlacedBet} PlacedBet
    @typedef {{ id: number, photo: string | null, body: string, at: string, bets: { look: any, bet: PlacedBet }[] }} Post */

const small = path => path.replace(/\.jpg$/, '-s.jpg');
const when = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** What the card says. Two or more bets are listed with how each came out.
    @param {PlacedBet[]} bets */
export function cardWords(bets, money = true) {
  const [b] = bets,
    text = bets.map(x => `${betTitle(x)} at ${betOdds(x)}`).join(', ');
  if (bets.length > 1) {
    const legs = bets.map(x => [betTitle(x), `${betOdds(x)}  ${betResult(x, money)}`]);
    return { small: '', title: `${bets.length} bets`, under: '', odds: '', legs, text };
  }
  const [l] = b.legs,
    many = b.legs.length > 1;
  return {
    small: many ? '' : [l.league, day(l.starts)].filter(Boolean).join(' · '),
    title: betTitle(b),
    under: many || l.selection === 'Draw' ? '' : l.match,
    odds: betOdds(b),
    legs: many ? b.legs.map(x => [legName(x), betOdds({ legs: [x] })]) : [],
    result: betResult(b, money),
    text,
  };
}

export function useProfiles() {
  const { rpc } = API;
  const known = new Map(); // id -> the profile as last fetched, shown while it is asked for again
  const urls = new Map(); // photo path -> { url, at }, renewed within the hour
  let id = null, // whose profile is open
    wrong = '',
    at = null, // the post open on it
    shapes = null, // the logo, once the card can be drawn
    draft = null; // the post being made
  const now = () => known.get(id);
  const posts = () => now()?.posts || [];
  const post = () => posts().find(p => p.id === at);

  const layer = document.createElement('div'),
    view = document.createElement('div');
  layer.className = 'prof';
  view.className = 'pview';
  for (const el of [layer, view]) {
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    $('.device').appendChild(el);
  }

  /* ---- Pictures ---- */
  const url = path => {
    const has = urls.get(path);
    return has && Date.now() - has.at < 50 * 60000 ? has.url : '';
  };
  async function sign(paths) {
    const due = paths.filter(p => !url(p));
    if (!due.length) return;
    await Promise.all(
      due.map(async path => {
        const link = await API.signed(path, 'posts').catch(() => '');
        if (link) urls.set(path, { url: link, at: Date.now() });
      }),
    );
    draw();
  }
  /** The bets of a post, over its photo; or the whole card where there is none. */
  function paint(canvas, bets, photo, money = true) {
    const g = canvas.getContext('2d');
    g.setTransform(canvas.width / PIC.w, 0, 0, canvas.height / PIC.h, 0, 0);
    if (photo) for (const b of bets) drawBubble(g, b.look, b.bet, money);
    else
      paintCard(
        g,
        cardWords(
          bets.map(b => b.bet),
          money,
        ),
        shapes,
      );
  }
  function paintAll() {
    if (!shapes) return;
    for (const c of $$('canvas[data-post]', layer).concat($$('canvas[data-post]', view))) {
      const p = posts().find(x => x.id === +c.dataset.post),
        is = p && JSON.stringify(p.bets);
      if (!p || c.painted === is) continue;
      c.width = +c.getAttribute('width'); // also clears it
      paint(c, p.bets, p.photo);
      c.painted = is;
    }
  }
  const picture = (p, path, w, h) =>
    `${p.photo ? (url(path) ? `<img src="${esc(url(path))}" alt="">` : '<i class="wait"></i>') : ''}<canvas width="${w}" height="${h}" data-post="${p.id}" aria-hidden="true"></canvas>`;
  const said = p => `${p.body ? `${p.body}. ` : ''}${p.bets.map(b => betSaid(b.bet)).join(' ')}`;

  /* ---- The page ---- */
  const button = (act, label, cls = '') =>
    `<button class="gb ${cls}" data-act="profile.${act}" data-id="${esc(id)}">${label}</button>`;
  function buttons(who) {
    if (who.is === 'me') return button('make', 'Post a bet', 'solid') + button('account', 'Account');
    if (who.is === 'friend') return button('message', 'Message', 'solid');
    if (who.is === 'asking') return button('accept', 'Accept friend request', 'solid');
    if (who.is === 'asked') return '<span class="t13 sec">Friend request sent</span>';
    return button('add', 'Add friend', 'solid');
  }
  function board(who) {
    if (!who.posts) return `<p class="pempty">Add ${esc(who.name)} as a friend to see their bets.</p>`;
    if (!who.posts.length)
      return `<p class="pempty">${who.is === 'me' ? 'Nothing here yet. Post a big win, or own up to a terrible idea.' : `${esc(who.name)} has not posted any bets yet.`}</p>`;
    return `<div class="pgrid">${who.posts
      .map(
        p =>
          `<button class="ptile" data-key="t${p.id}" data-act="profile.post" data-id="${p.id}" aria-label="${esc(said(p))}">${picture(p, p.photo && small(p.photo), 360, 640)}</button>`,
      )
      .join('')}</div>`;
  }
  function page() {
    const who = now();
    if (!who) return `<p class="pempty" ${wrong ? 'role="alert"' : ''}>${esc(wrong || 'Loading…')}</p>`;
    const name = who.is === 'me' ? 'You' : who.name,
      best = Math.max(0, ...posts().flatMap(p => p.bets.map(b => (b.bet.status === 'won' ? b.bet.payout : 0))));
    return `<div class="phead">${avatar(name, 84)}<div><h3>${esc(who.name)}</h3><p>@${esc(who.username)}</p>
        <p>Member since ${new Date(who.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</p></div></div>
      ${who.posts?.length ? `<div class="pstats"><span><b>${who.posts.length}</b> ${who.posts.length === 1 ? 'post' : 'posts'}</span>${best ? `<span><b>${pounds(best)}</b> best win</span>` : ''}</div>` : ''}
      <div class="pacts">${buttons(who)}</div>${wrong ? `<p class="fault" role="alert">${esc(wrong)}</p>` : ''}${board(who)}`;
  }
  /* The legs of its bets that can still be bet on, at today's prices. A bet with any match closed is left out. */
  function openLegs(p) {
    const legs = new Map();
    for (const { bet } of p.bets) {
      const today = bet.legs.map(l => ({
        ...l,
        price: Groups.fixtures.find(f => f.id === l.event)?.prices[l.selection],
      }));
      if (bet.status === 'open' && today.every(l => l.price)) for (const l of today) legs.set(l.event, l);
    }
    return [...legs.values()];
  }
  function viewer(p) {
    const who = now(),
      mine = who.is === 'me',
      i = posts().indexOf(p),
      legs = mine ? [] : openLegs(p),
      on = legs.every(l => isPlaced(l.event, l.selection));
    return `<div class="sthead">${avatar(mine ? 'You' : who.name, 32)}<b>${esc(who.name)}<small>${when(p.at)}</small></b><button data-act="profile.shut" aria-label="Close">${I.x}</button></div>
      <div class="pstage" data-key="s${p.id}"><div class="ppic" role="img" aria-label="${esc(said(p))}">${picture(p, p.photo, PIC.w, PIC.h)}</div>
        ${i > 0 ? '<button class="sttap l" data-act="profile.turn" data-v="-1" aria-label="Newer post"></button>' : ''}${i < posts().length - 1 ? '<button class="sttap r" data-act="profile.turn" data-v="1" aria-label="Older post"></button>' : ''}</div>
      ${p.body && !p.photo ? `<p class="pcap">${esc(p.body)}</p>` : ''}
      <div class="stfoot">${
        mine
          ? '<button class="quiet" data-act="profile.delete">Delete</button><button class="go" data-act="profile.share">Share</button>'
          : `<button class="quiet" data-act="profile.report">Report</button>${legs.length ? `<button class="go" data-act="profile.copy" ${on ? 'disabled' : ''}>${on ? 'On your slip' : 'Add to bet slip'}</button>` : ''}`
      }</div>`;
  }
  function draw() {
    layer.hidden = !id;
    const p = id && post();
    view.hidden = !p;
    if (!id) layer.textContent = '';
    else {
      const who = now();
      layer.setAttribute('aria-label', who ? `${who.name}’s profile` : 'Profile');
      morph(
        layer,
        `<div class="nav" data-key="nav"><button class="nb l" data-act="profile.close" aria-label="Back">${I.chevL}</button><h2>${who ? `@${esc(who.username)}` : ''}</h2><span></span></div>
        <div class="fill vscroll pbody" data-key="body">${page()}</div>`,
      );
    }
    if (p) {
      view.setAttribute('aria-label', `Post from ${now().name}`);
      morph(view, viewer(p));
    } else view.textContent = '';
    paintAll();
  }
  async function load() {
    const whose = id;
    try {
      const got = await rpc('profile', { p_user: whose });
      known.set(whose, got);
      if (id !== whose) return;
      wrong = '';
      draw();
      sign((got.posts || []).filter(p => p.photo).map(p => small(p.photo)));
    } catch (e) {
      if (id !== whose) return;
      if (!(e instanceof TypeError)) known.delete(whose); // no longer a friend, say. Offline, the last copy stays
      wrong = API.why(e);
      draw();
    }
  }
  function open(whose) {
    if (!whose) return;
    // above whatever it was opened from, but under anything opened from it
    layer.classList.toggle('over', !!S.sheet || !!$('.device > .ov, #overlays > *'));
    const story = $('.story:not([hidden])');
    if (story) $('[data-act="group.closestory"]', story).click();
    id = whose;
    at = null;
    wrong = '';
    draw();
    $('.pbody', layer).scrollTop = 0;
    load();
    ready();
  }
  /* The logo and the typeface, before anything is drawn. */
  function ready() {
    if (!shapes)
      Promise.all([cardParts(), artFonts()]).then(([got]) => {
        shapes = got;
        paintAll();
        preview();
      });
  }
  function close() {
    id = at = null;
    draw();
  }
  function show(which) {
    at = which;
    draw();
    const p = post();
    if (!p) return;
    // the next one along is fetched before it is reached
    const next = posts()[posts().indexOf(p) + 1];
    sign([p, next].filter(x => x?.photo).map(x => x.photo)).then(() => {
      if (next?.photo && url(next.photo)) new Image().src = url(next.photo);
    });
  }

  /* ---- Posting ---- */
  const FEW = 8;
  const chosen = () => draft.picked.map(n => draft.bets.find(b => b.id === n));
  function making() {
    const d = draft;
    if (!d) return '';
    if (!d.bets) return `<p class="pempty">${esc(d.wrong || 'Loading your bets…')}</p>`;
    if (!d.bets.length) return '<p class="pempty">Place a bet first, then show it off here.</p>';
    const rows = d.bets
      .slice(0, d.shown)
      .map(b => {
        const on = d.picked.includes(b.id);
        return `<button class="rw pbet" data-key="b${b.id}" data-act="profile.pick" data-id="${b.id}" aria-pressed="${on}"><span class="tick ${on ? 'on' : ''}">${on ? I.chkfill : I.circle}</span><span class="grow"><b>${esc(b.legs.length > 1 ? b.legs.map(legName).join(' / ') : betTitle(b))}</b><small>${esc(b.legs.length > 1 ? `${betTitle(b)} at ${betOdds(b)}` : `${b.legs[0].match} at ${betOdds(b)}`)}</small></span><span class="t13 ${b.status === 'won' ? 'good' : b.status === 'lost' ? 'bad' : 'sec'}">${b.status === 'open' ? 'Open' : betResult(b)}</span></button>`;
      })
      .join('');
    const n = d.picked.length,
      off = n && !d.busy ? '' : 'disabled';
    return `${formSec('Choose one or more bets', rows + (d.bets.length > d.shown ? '<button class="rw c-brand" data-act="profile.older">Show older bets</button>' : ''))}
      ${formSec('On a photo', `<label class="rw cta pick ${off}"><span>Add a photo</span><input type="file" accept="image/*" data-post-photo ${off} aria-label="Add a photo"></label>`, 'Your bets go on it as bubbles. Drag them about, and tap one to change its design.')}
      ${
        n
          ? `<div class="sec-h">Or as a card</div><div class="socialpic"><canvas width="540" height="960" data-card role="img" aria-label="${esc(cardWords(chosen()).text)}"></canvas></div>
        ${formSec('', `<div class="rw"><textarea data-post-words maxlength="300" rows="2" placeholder="Add a caption" aria-label="Caption">${esc(d.body)}</textarea></div><button class="rw cta" data-act="profile.card" ${off}>${d.busy ? 'Posting…' : 'Post the card'}</button>`, 'Your friends can see your posts, with the stakes and results of the bets on them.')}`
          : ''
      }`;
  }
  function preview() {
    const c = S.sheet?.type === 'postbet' && draft?.bets && $('canvas[data-card]');
    if (!c || !shapes || !draft.picked.length) return;
    paint(
      c,
      chosen().map(bet => ({ bet })),
      null,
    );
  }
  const redraft = () => {
    if (S.sheet?.type !== 'postbet') return;
    renderSheet();
    preview();
  };
  SHEETS.postbet = {
    title: 'Post a bet',
    left: 'Cancel',
    label: 'Post a bet',
    body: making,
    discard: 'Discard this post?',
    dirty: () => !!draft?.body.trim(),
  };
  async function make() {
    const mine = (draft = {
      bets: null,
      picked: [],
      shown: FEW,
      body: '',
      key: crypto.randomUUID(),
      busy: false,
      wrong: '',
    });
    layer.classList.remove('over');
    openSheet('postbet');
    ready();
    try {
      const bets = await rpc('bets_to_post');
      if (draft === mine) mine.bets = bets;
    } catch (e) {
      mine.wrong = API.why(e);
    }
    redraft();
  }
  async function send(args) {
    await API.sure('post_create', args);
    // posted from the plus menu, it is shown where it went
    if (id) await load();
    else open(API.signedInAs());
    toast('Posted to your profile');
  }
  async function photographed(file) {
    const { bets } = draft,
      image = await openPhoto(file),
      job = { size: 0, path: '' };
    HOOKS.makePost({
      image,
      bets,
      chosen: chosen(),
      async send({ picture, thumb, marks, words, key }) {
        if (job.size !== picture.size) {
          // trying again does not upload it twice
          const path = `${await API.userId()}/${crypto.randomUUID()}.jpg`;
          await Promise.all([API.upload(path, picture, 'posts'), API.upload(small(path), thumb, 'posts')]);
          Object.assign(job, { size: picture.size, path });
        }
        await send({ p_photo: job.path, p_body: words, p_bets: marks, p_key: key });
      },
    });
    closeSheet();
  }
  document.addEventListener('change', e => {
    if (!e.target.matches?.('[data-post-photo]') || !e.target.files[0]) return;
    photographed(takeFile(e.target)).catch(err => fault(err.message));
  });
  document.addEventListener('input', e => {
    if (draft && e.target.matches?.('[data-post-words]')) draft.body = e.target.value;
  });

  HOOKS.newPost = make;
  const actions = {
    open: v => open(v),
    close,
    post: v => show(+v),
    shut: () => show(null),
    turn: (_, v) => show(posts()[posts().findIndex(p => p.id === at) + +v]?.id ?? at),
    make,
    older() {
      draft.shown += 20;
      redraft();
    },
    pick(v) {
      const n = +v;
      draft.picked = draft.picked.includes(n) ? draft.picked.filter(x => x !== n) : [...draft.picked, n];
      draft.key = crypto.randomUUID();
      redraft();
    },
    async card() {
      const d = draft;
      if (d.busy) return;
      d.busy = true;
      redraft();
      try {
        await send({ p_photo: null, p_body: d.body, p_bets: d.picked.map(bet => ({ bet })), p_key: d.key });
        d.body = '';
        closeSheet();
      } catch (e) {
        d.busy = false;
        redraft();
        throw e;
      }
    },
    account() {
      layer.classList.remove('over');
      close();
      HOOKS.openAccount();
    },
    message(v) {
      close();
      closeSheet();
      HOOKS.openThread(v);
    },
    async accept(v) {
      await rpc('friend_respond', { p_user: v, p_accept: true });
      await Promise.all([load(), Social.update()]);
    },
    async add() {
      await rpc('friend_request', { p_username: now().username });
      await Promise.all([load(), Social.update()]);
    },
    async delete() {
      const p = post();
      if (!(await ask({ title: 'Delete this post?', action: 'Delete', destructive: true }))) return;
      await rpc('post_delete', { p_id: p.id });
      at = null;
      await load();
    },
    async report() {
      const p = post(),
        why = await ask(REPORT);
      if (!why) return;
      await rpc('post_report', { p_id: p.id, p_reason: why });
      at = null;
      await load();
      toast('Reported');
    },
    copy() {
      for (const l of openLegs(post()))
        if (!isPlaced(l.event, l.selection)) HOOKS.placeBet(l.event, { name: l.selection, odds: l.price });
      toast('Added to your bet slip');
      draw();
    },
    /* Out of the app it goes without the stakes or what they returned. */
    share() {
      const p = post();
      layer.classList.remove('over');
      at = null;
      draw();
      openShare(plainWords(cardWords(p.bets.map(b => b.bet)).text), {
        picture: async () => {
          const canvas = document.createElement('canvas');
          canvas.width = PIC.w;
          canvas.height = PIC.h;
          if (p.photo) {
            const r = await fetch(await API.signed(p.photo, 'posts'));
            if (!r.ok) throw new Error('no photo');
            canvas.getContext('2d').drawImage(await openPhoto(await r.blob()), 0, 0, PIC.w, PIC.h);
          }
          paint(canvas, p.bets, p.photo, false);
          return new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('empty'))), 'image/jpeg', 0.85));
        },
      });
    },
  };
  addActions('profile', actions, async (name, { id: whose, v }) => {
    try {
      await actions[name](whose, v);
    } catch (e) {
      fault(API.why(e));
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !id || $('.ask') || S.sheet) return;
    if (at) show(null);
    else close();
  });
}
