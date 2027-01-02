/* Closed beta: real accounts, bets and games from Supabase. The demo at /app is unaffected.
   Friends, group bets and watch parties are in server-social.js and server-groups.js. */
import { money, pounds } from './rules.js';
import { API } from './api.js';
import { human } from './human.js';
import { Saved } from './saved.js';
import { ACTIONS, HOOKS, addActions } from './hooks.js';
import { S, accaStake, single } from './state.js';
import { I, PHOTOS, esc, squarePhoto, takeFile } from './helpers.js';
import { ask, fault, toast } from './dialogs.js';
import { FRAMES, avatar } from './page-foryou.js';
import { renderAll, renderBalances } from './pages.js';
import { ACCOUNT, SHEETS, closeSheet, formSec } from './sheets.js';
import { cap } from './games.js';
import { startApp } from './main.js';
import { useTrace } from './trace.js';
import { Install } from './install.js';
import { announceFounders, skinSection, useDicePicker, useSkins } from './skins.js';
import { returnToPlace, useUpdates } from './update.js';
import { Fixtures } from './fixtures.js';
import { useServerGames } from './server-games.js';
import { useServerSocial } from './server-social.js';
import { useLiarsDice } from './liars.js';
import { useGroups } from './server-groups.js';
import { useGroupBets } from './group-bets.js';
import { useGroupEvents } from './group-events.js';
import { useGroupActions, useServerGroups } from './group-actions.js';
import { useForYou } from './foryou.js';
import { setInviteCode, useInvites } from './invites.js';
import { useShare } from './share.js';
import { useProfiles } from './profile.js';
import { whoLink } from './who.js';
import { useSaferPlay } from './safer.js';
import { useRouletteTable } from './table.js';
import { useNews } from './news.js';
import { useMiniMenu } from './minis.js';
import { useDuels } from './duels.js';
import { useQuickGames } from './quick.js';
import { useOmens } from './omens.js';
import { useSolo } from './solo.js';
import { useTavern } from './tavern.js';
import { useGameBoards } from './game-boards.js';
import { useGolf } from './golf.js';
import { useTarot } from './tarot.js';
import { useLeaderboard } from './leaderboard.js';
import { useBack } from './back.js';
import { accentRow, useAccent } from './accent.js';

useAccent();
useUpdates();
useNews();
(() => {
  const { save, restore, call, token, rpc, get } = API;
  const gate = document.getElementById('login');
  const $f = name => gate.querySelector(`form[data-step="${name}"]`);
  const error = gate.querySelector('[role=alert]');
  let me = null,
    bets = [],
    email = '',
    slipKey = null,
    social = null;

  const splash = document.getElementById('splash');
  function show(step) {
    splash.hidden = true;
    gate.hidden = false;
    gate.querySelectorAll('form').forEach(f => (f.hidden = f.dataset.step !== step));
    $f(step)?.querySelector('input')?.focus();
  }
  const fail = e => {
    error.textContent = e.message;
  };

  function onSubmit(name, fn) {
    $f(name).addEventListener('submit', async e => {
      e.preventDefault();
      error.textContent = '';
      const button = e.target.querySelector('button[type=submit]');
      button.disabled = true;
      try {
        await fn(e.target.elements);
      } catch (err) {
        fail(err);
      }
      button.disabled = false;
    });
  }
  const ASKED = 'prpht-asked';
  onSubmit('email', async f => {
    email = f.email.value.trim();
    try {
      localStorage.setItem(ASKED, email.toLowerCase()); // so the link can be matched to whoever asked for it
    } catch {}
    await call('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), {
      email,
      create_user: true,
      ...(await human()),
    });
    show('code');
  });
  onSubmit('code', async f => {
    const token = f.code.value.trim();
    /* Invite codes are ten letters and numbers; emailed codes are numbers only. */
    if (/^(?=.*[a-f])[0-9a-f]{10}$/i.test(token))
      throw new Error('That’s your invite code. Tap the link in your email first, then enter it on the next screen.');
    save(await call('/auth/v1/verify', { type: 'email', email, token }));
    await enter();
  });
  /* Anyone can send anyone a sign-in link, so one never quietly signs you in to someone else's account.
     The server says whose link it is. It goes straight in if that address was typed in this browser, or is already
     signed in here. Otherwise (asked for in another browser, or not asked for at all) the person is shown the address first. */
  let offered = null;
  async function arrive(refresh) {
    const signedIn = restore() && API.signedInAs();
    let link;
    try {
      // only what the server returns is used, never the tokens' own claims
      link = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: refresh });
    } catch {
      if (signedIn) return enter();
      show('email');
      return fail(new Error(STALE));
    }
    const whose = (link.user?.email || '').toLowerCase();
    let asked = null;
    try {
      asked = localStorage.getItem(ASKED);
    } catch {}
    if (whose && (signedIn ? signedIn === link.user.id : asked === whose)) return accept(link);
    offered = link;
    document.getElementById('b-whose').textContent = whose || 'an unknown address';
    show('confirm');
  }
  const STALE = 'That sign-in link has expired or was already used. Ask for a new one.';
  function accept(link) {
    try {
      localStorage.removeItem(ASKED);
    } catch {}
    save(link);
    return enter();
  }
  onSubmit('confirm', () => accept(offered));
  gate.querySelector('[data-decline]').addEventListener('click', async () => {
    offered = null;
    error.textContent = '';
    if (!restore()) return show('email');
    try {
      await enter();
    } catch (e) {
      show('email');
      fail(e);
    }
  });
  /* A code does nothing until the NDA is signed; the database checks that too. */
  let nda = null;
  const stored = () => {
    try {
      return localStorage.getItem('prpht-invite');
    } catch {
      return null;
    }
  };
  async function beforeJoining() {
    await useTrace(rpc).catch(() => {});
    nda = await rpc('current_nda');
    if (!nda) {
      show('none');
      return fail(new Error('Joining is not open yet. Try again later.'));
    }
    if (nda.needs_code) {
      // the agreement is shown only once an invite code has been checked
      const saved = stored();
      if (saved)
        try {
          await rpc('check_invite', { p_code: saved });
          return beforeJoining();
        } catch (e) {
          fail(e);
        }
      return show('invite');
    }
    if (!nda.signed) {
      document.getElementById('nda-text').textContent = nda.body;
      return show('nda');
    }
    const code = stored();
    if (code) $f('join').elements.invite.value = code;
    show('join');
  }
  onSubmit('invite', async f => {
    await rpc('check_invite', { p_code: f.code.value });
    try {
      localStorage.setItem('prpht-invite', f.code.value.trim().toUpperCase());
    } catch {}
    await beforeJoining();
  });
  onSubmit('nda', async f => {
    await rpc('sign_nda', { p_version: nda.version, p_name: f.signed.value, p_agree: f.agree.checked });
    await beforeJoining();
  });
  gate.querySelector('[data-copy-nda]').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([nda.body], { type: 'text/plain' }));
    a.download = 'prpht-agreement.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  onSubmit('join', async f => {
    await rpc('join_beta', {
      p_code: f.invite.value,
      p_username: f.username.value,
      p_display: f.display.value,
      p_born: f.born.value,
    });
    await enter();
  });
  gate.querySelectorAll('[data-back]').forEach(b =>
    b.addEventListener('click', () => {
      save(null);
      error.textContent = '';
      show('email');
    }),
  );

  /* The shared parts, then the beta's own. In this order: some wrap what an earlier one put in place. */
  function load() {
    if (S.started) return; // a second try at opening
    startApp();
    useGroups();
    useGroupBets();
    useGroupEvents();
    useGroupActions();
    useInvites();
    useShare();
    useProfiles();
  }

  /* ---- Profile pictures ---- */
  let faceList = [];
  const addresses = new Map(); // storage path -> signed address, renewed within the hour
  async function address(path) {
    const known = addresses.get(path);
    if (known && Date.now() - known.at < 50 * 60000) return known.url;
    const url = await API.signed(path, 'avatars');
    addresses.set(path, { url, at: Date.now() });
    Saved.keep('addresses', [...addresses]);
    return url;
  }
  const mine = () => faceList.find(f => f.mine) || {};
  let savingPhoto = false;
  async function savePhoto(blob) {
    const path = `${await API.userId()}/${crypto.randomUUID()}.jpg`;
    await API.upload(path, blob, 'avatars');
    await rpc('set_avatar', { p_path: path });
  }
  /* Shown once, after joining. */
  function photoStep() {
    const form = $f('photo'),
      preview = form.querySelector('[data-preview]');
    let blob = null;
    const draw = url => {
      preview.innerHTML = url
        ? `<img class="av" src="${url}" width="132" height="132" alt="Your photo">`
        : `<span class="preview-face av ini">${me.display_name[0].replace(/[<&]/, '')}</span>`;
      preview.className = form.elements.frame.checked ? 'framed' : '';
      preview.style.cssText = 'width:144px;height:144px;display:inline-grid;place-items:center';
    };
    let url = null;
    draw();
    form.elements.file.onchange = async e => {
      const file = takeFile(e.target);
      if (!file) return;
      error.textContent = '';
      try {
        blob = await squarePhoto(file);
        url = URL.createObjectURL(blob);
        draw(url);
      } catch (err) {
        fail(err);
      }
    };
    form.elements.frame.onchange = () => draw(url);
    show('photo');
    return new Promise((/** @type {(value?: any) => void} */ done) => {
      const finish = () => {
        try {
          localStorage.setItem('prpht-photo-asked', '1');
        } catch {}
        done();
      };
      form.querySelector('[data-skip]').onclick = finish;
      form.onsubmit = async e => {
        e.preventDefault();
        error.textContent = '';
        const button = form.querySelector('button[type=submit]');
        button.disabled = true;
        try {
          if (blob) await savePhoto(blob);
          await rpc('set_frame', { p_show: form.elements.frame.checked });
          faceList = await rpc('faces');
          finish();
        } catch (err) {
          fail(err);
        }
        button.disabled = false;
      };
    });
  }
  /* Put real pictures and frames wherever a name is drawn. */
  async function applyFaces() {
    faceList = await rpc('faces').catch(() => faceList);
    FRAMES.clear();
    for (const f of faceList) {
      const names = [f.name.toLowerCase(), ...(f.mine ? ['you'] : [])];
      const url = f.photo && (await address(f.photo).catch(() => null));
      for (const k of names) {
        if (url) PHOTOS[k] = url;
        else if (f.mine || !f.photo) delete PHOTOS[k]; // no picture: back to the initial
        if (f.frame) FRAMES.add(k);
      }
    }
  }

  /* The account page's sections start closed, so it reads as a short menu. */
  const openSecs = new Set();
  function folded(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    for (const head of [...t.content.children].filter(c => c.classList.contains('sec-h'))) {
      const name = head.textContent,
        box = document.createElement('details'),
        title = document.createElement('summary');
      box.className = 'acc';
      box.dataset.sec = name;
      box.dataset.key = 'acc-' + name;
      box.open = openSecs.has(name);
      title.textContent = name;
      const group = head.nextElementSibling;
      head.replaceWith(box);
      box.append(title, group);
      if (box.nextElementSibling?.classList.contains('sec-f')) box.append(box.nextElementSibling);
    }
    return t.innerHTML;
  }
  document.addEventListener(
    'toggle',
    e => {
      const n = e.target.dataset?.sec;
      if (n) openSecs[e.target.open ? 'add' : 'delete'](n);
    },
    true,
  );

  async function enter() {
    const saved = await Saved.begin(API.signedInAs());
    if (saved) for (const [path, known] of Saved.peek('addresses') || []) addresses.set(path, known);
    me = await rpc('my_account');
    if (!me) return beforeJoining();
    if (me.suspended) {
      show('none');
      return fail(new Error('This account is suspended.'));
    }
    if (!saved) {
      await rpc('claim_allowance');
      me = await rpc('my_account');
    }
    await useTrace(rpc).catch(() => {});
    faceList = await rpc('faces').catch(() => []);
    let asked;
    try {
      asked = localStorage.getItem('prpht-photo-asked');
    } catch {}
    if (!saved && faceList.length && !mine().photo && !asked) await photoStep();
    // the splash covers the app until there is something real to show
    const stage = document.querySelector('.stage');
    gate.hidden = true;
    splash.hidden = false;
    stage.hidden = false;
    try {
      await start(saved);
    } catch (e) {
      Saved.clear();
      stage.hidden = true;
      gate.hidden = false;
      throw e;
    } finally {
      splash.hidden = true;
    }
    if (saved) Saved.end(catchUp);
    announceFounders(ask, toast);
  }
  /* The app opened from the copy on this phone. Fetch today's, and stop showing it to anyone no longer allowed in. */
  let catchUp;
  const leave = () => {
    Saved.clear();
    location.reload();
  };
  async function start(saved) {
    load();
    useSkins({ founders: true });
    useAccount();
    S.me = me.display_name;
    useRealBoard();
    const resume = useServerGames(rpc);
    social = useServerSocial(rpc, refresh);
    useLiarsDice({ rpc });
    const groups = useServerGroups(rpc, get, async () => {
      await refresh();
      renderBalances();
    });
    // the account page: this file's part, then what each module added to ACCOUNT, in the order they started
    SHEETS.account.body = () => folded(accountSheet() + ACCOUNT.map(section => section()).join(''));
    const quiet = e => toast(e.message);
    await Promise.all([
      refresh().catch(e => fault(e.message)),
      loadBoard().catch(quiet),
      useSaferPlay(rpc).catch(quiet),
      resume().catch(quiet),
      social.start(me.username).catch(quiet),
      groups.start().catch(quiet),
    ]);
    renderAll();
    catchUp = async () => {
      try {
        const account = await rpc('my_account');
        if (!account || account.suspended) return leave();
        await rpc('claim_allowance');
      } catch (e) {
        if (e.status === 401 || !API.restore()) leave();
        throw e;
      } // signed out elsewhere
      await Promise.all([refresh(), loadBoard(), resume(), social.catchUp(), groups.catchUp()]);
      await applyFaces().catch(() => {});
      renderAll();
    };
    useForYou({
      rpc,
      events: () => events,
      bets: () => bets,
      friendBets: groups.friendBets,
      placed: async reload => {
        await refresh();
        if (reload) await loadBoard();
        renderAll();
      },
    });
    if (!saved || [...addresses.values()].some(a => Date.now() - a.at < 50 * 60000)) await applyFaces().catch(() => {});
    S.pictureButton = true;
    const table = useRouletteTable({ rpc });
    useMiniMenu({ openTable: table.open });
    const duels = useDuels({ rpc, refresh });
    const quick = useQuickGames({ rpc, refresh });
    useSolo({ rpc, refresh, duels, quick, table });
    useOmens({ rpc, refresh });
    useTavern();
    useGameBoards({ rpc, duels, quick });
    useDicePicker();
    useGolf();
    useTarot({ again: () => me.admin });
    useLeaderboard(rpc);
    renderAll();
    useBack();
    returnToPlace();
    namePrompt().catch(() => {});
    rpc('invite_for_message')
      .then(setInviteCode)
      .catch(() => {});
  }

  /* A note from an admin suggesting a new display name. "Not now" asks again the next time the app opens. */
  async function namePrompt() {
    const note = await rpc('name_prompt');
    if (!note || !(await ask({ title: note.title, text: note.message, action: 'Yes', cancel: 'Not now' }))) return;
    await rpc('accept_name_prompt');
    await refresh();
    S.me = me.display_name;
    renderAll();
    toast('Your name is now ' + me.display_name);
  }

  let hideText = null; // null until the database can say, and the setting is left off the page
  async function refresh() {
    [me, bets, record, hideText] = await Promise.all([
      rpc('my_account'),
      rpc('my_bets'),
      rpc('my_record').catch(() => null),
      rpc('message_privacy').catch(() => null),
    ]);
    S.balance = me.balance / 100;
  }

  /* The Bet slip page shows real fixtures: the demo's board code, fed from the database. */
  const when = iso =>
    new Date(iso).toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  let events = {};
  async function loadBoard() {
    const rows = await Fixtures.load();
    events = {};
    const sports = {};
    for (const r of rows) {
      events[r.id] = { match: r.match, starts: r.starts };
      const order = p => (p.name === r.home ? 0 : p.name === 'Draw' ? 1 : p.name === r.away ? 2 : 3);
      const picks = [...r.prices].sort((a, b) => order(a) - order(b)).map(p => ({ label: p.name, sel: { ...p } }));
      const g = (sports[r.sport] ||= { sport: r.sport, count: 0, leagues: [] });
      let l = g.leagues.find(x => x.league === r.league);
      if (!l) g.leagues.push((l = { league: r.league, events: [] }));
      l.events.push({
        fixture: { id: r.id, match: r.match, time: when(r.starts) },
        markets: [{ name: r.outright ? 'Winner' : 'Match result', picks }],
      });
      g.count++;
    }
    S.board = Object.values(sports);
    // drop slip selections that have closed or changed price
    const live = new Set(rows.flatMap(r => r.prices.map(p => `${r.id}:${p.name}:${p.odds}`)));
    S.bets = S.bets.filter(b => live.has(`${b.matchId}:${b.selection}:${b.odds}`));
    renderAll();
  }

  function useRealBoard() {
    S.board = [];
    S.bets = [];
    HOOKS.fixture = id => events[id];
    const demoPlace = HOOKS.placeBet;
    // The demo's other pages still list made-up fixtures, which cannot be bet on here.
    HOOKS.placeBet = (fx, sel) => {
      if (!events[fx]) return fault('Betting on that has closed');
      slipKey = null;
      demoPlace(fx, sel);
    };
    HOOKS.runSimulation = placeSlip; // the slip's main button
  }

  async function placeSlip() {
    if (S.simulating || !S.bets.length) return;
    S.simulating = true;
    renderAll();
    const singles = S.bets.map(b => ({
      event: b.matchId,
      selection: b.selection,
      price: b.odds,
      stake: Math.round(single(b) * 100),
    }));
    const acca = Math.round(accaStake() * 100) || null,
      slip = JSON.stringify([singles, acca]);
    const count = singles.filter(b => b.stake).length + (acca ? 1 : 0);
    if (!count) {
      S.simulating = false;
      renderAll();
      return fault('Choose a stake first');
    }
    // the same key is reused if a send fails, so a retry can't charge twice
    if (!slipKey?.startsWith(slip)) slipKey = slip + ':' + crypto.randomUUID();
    try {
      await rpc('place_slip', { p_singles: singles, p_acca: acca, p_key: slipKey });
      slipKey = null;
      S.simulating = false;
      S.bets = [];
      S.accaStake = null;
      closeSheet();
      toast(count > 1 ? 'Bets placed' : acca ? 'Accumulator placed' : 'Bet placed');
      await refresh();
    } catch (e) {
      S.simulating = false;
      fault(e.message.charAt(0).toUpperCase() + e.message.slice(1));
      if (/price|closed|offered/.test(e.message)) await loadBoard().catch(() => {});
    }
    renderAll();
  }

  const KINDS = {
    stake: 'Bet placed',
    return: 'Stake returned',
    winnings: 'Winnings',
    welcome: 'Welcome credit',
    allowance: 'Weekly credit',
    refill: 'Top-up',
    adjustment: 'Adjustment',
  };
  /* Net profit or loss, and wins per loss, over everything that has finished. */
  let record = null;
  function recordSection() {
    if (!record) return '';
    const { net, won, lost } = record;
    const ratio = lost ? (won / lost).toFixed(2) : won ? String(won.toFixed(2)) : '–';
    return formSec(
      'Record',
      `<div class="rw stats"><div><b class="${net > 0 ? 'good' : net < 0 ? 'bad' : ''}">${net > 0 ? '+' : net < 0 ? '-' : ''}${pounds(Math.abs(net))}</b><span>Net</span></div><div><b>${won}–${lost}</b><span>Won–lost</span></div><div><b>${ratio}</b><span>Ratio</span></div></div>`,
      'Finished bets, games, head to head and group bets. Refunds and ties count neither way.',
    );
  }
  function accountSheet() {
    const rows = me.history
      .map(
        h => `<div class="rw hist"><div class="grow"><b>${esc(KINDS[h.kind] || h.kind)}</b><span class="block">${esc(h.memo || new Date(h.created_at).toLocaleDateString('en-GB'))}</span></div>
      <div class="r"><b class="${h.amount > 0 ? 'good' : 'bad'}">${h.amount > 0 ? '+' : '-'}${pounds(Math.abs(h.amount))}</b></div></div>`,
      )
      .join('');
    const seg = ['system', 'light', 'dark']
      .map(
        v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`,
      )
      .join('');
    const btn = (act, label, cls = '') => `<button class="rw ${cls}" data-act="account.${act}">${label}</button>`;
    const betRows = bets
      .map(
        b => `<div class="rw hist"><div class="grow"><b>${esc(b.legs.map(l => l.selection).join(' / '))}</b><span class="block">${esc(b.legs.map(l => l.match).join(' / '))}</span></div>
      <div class="r"><b class="${b.status === 'won' ? 'good' : b.status === 'lost' ? 'bad' : ''}">${b.status === 'won' ? '+' + pounds(b.payout) : pounds(b.stake)}</b><span>${cap(b.status)}</span></div></div>`,
      )
      .join('');
    return `<div class="mt16 group"><div class="p14-16 rw">${whoLink(API.signedInAs(), `${avatar('You', 60)}<span><b class="t17">${esc(me.display_name)}</b><small>@${esc(me.username)} · Member since ${new Date(me.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</small></span>${I.chevR}`, 'You')}</div></div>
      ${
        faceList.length
          ? formSec(
              'Profile picture',
              `<label class="rw pick"><span class="c-brand">${savingPhoto ? 'Saving photo…' : mine().photo ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" data-beta-photo ${savingPhoto ? 'disabled' : ''} aria-label="${mine().photo ? 'Change photo' : 'Add a photo'}"></label>` +
                (mine().photo ? btn('nophoto', 'Remove photo', 'destr') : '') +
                `<div class="rw"><div class="grow">Founding tester frame<small>For everyone testing the beta</small></div><button class="switch" role="switch" aria-checked="${!!mine().frame}" data-act="account.frame" aria-label="Founding tester frame"></button></div>`,
            )
          : ''
      }
      ${formSec(
        'Balance',
        `<div class="block rw"><div class="big js-bal">${money(S.balance)}</div></div>` +
          (me.balance < 100 ? btn('refill', 'Top up to £10') : ''),
        'Demo only. £ here is pretend money: nothing can be paid in or taken out. Bets, games, head to head and group bets are saved to your account. Messages are not end-to-end encrypted, and reported ones are read by an admin.',
      )}
      ${recordSection()}
      ${formSec('Your bets', betRows || '<div class="t13 rw ter">No bets yet</div>')}
      ${formSec('Balance history', rows)}
      ${Install.section()}
      ${
        hideText === null
          ? ''
          : formSec(
              'Privacy',
              `<div class="rw"><div class="grow">Hide message text<small>Notifications say only who it is from</small></div><button class="switch" role="switch" aria-checked="${hideText}" data-act="account.hidetext" aria-label="Hide message text"></button></div>`,
            )
      }
      ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>${accentRow()}`)}
      ${skinSection()}
      ${me.admin ? formSec('Admin', btn('invite', 'Create an invite code') + btn('admin', 'Results and manual events')) : ''}
      ${formSec('Account', btn('export', 'Download my data') + btn('signout', 'Sign out') + btn('delete', 'Delete account', 'destr'))}`;
  }

  const actions = {
    async nophoto() {
      await rpc('set_avatar', { p_path: null });
      await applyFaces();
      renderAll();
    },
    async frame() {
      await rpc('set_frame', { p_show: !mine().frame });
      await applyFaces();
      renderAll();
    },
    async hidetext() {
      hideText = await rpc('message_privacy', { p_hide: !hideText });
      renderAll();
    },
    async admin() {
      location.href = 'admin.html';
    },
    async refill() {
      await rpc('refill');
      await refresh();
      renderAll();
    },
    async invite() {
      const code = await rpc('create_invite');
      if (
        await ask({
          title: 'Invite code',
          text: 'Each one works once.',
          action: 'Copy',
          cancel: 'Done',
          input: { label: 'Invite code', value: code, readonly: true, rows: 1 },
        })
      )
        navigator.clipboard.writeText(code).then(
          () => toast('Code copied'),
          () => fault('Could not copy'),
        );
    },
    async export() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(await rpc('export_me'), null, 2)], { type: 'application/json' }),
      );
      a.download = 'prpht-my-data.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async signout() {
      await social?.signOut().catch(() => {});
      try {
        await call('/auth/v1/logout?scope=global', {}, await token());
      } catch {}
      save(null);
      location.reload();
    },
    async delete() {
      if (
        !(await ask({
          title: 'Delete your account?',
          text: 'This removes your sign-in and profile and cannot be undone. We will email you a code to confirm it is you.',
          action: 'Email me a code',
          destructive: true,
        }))
      )
        return;
      // the address comes from the signed-in session, so the code can only go to its owner
      const email = JSON.parse(atob((await token()).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email;
      await call('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), {
        email,
        create_user: false,
        ...(await human()),
      });
      const code = await ask({
        title: 'Enter the code',
        text: `We emailed a code to ${email}. Entering it here deletes your account.`,
        action: 'Delete account',
        destructive: true,
        input: { label: 'Code from the email', rows: 1, max: 10 },
      });
      if (!code) return;
      save(await call('/auth/v1/verify', { type: 'email', email, token: code }));
      await rpc('delete_me');
      save(null);
      location.reload();
    },
  };
  document.addEventListener('change', async e => {
    const file = e.target.matches?.('[data-beta-photo]') && takeFile(e.target);
    if (!file) return;
    S.fault = ''; // an old message left up would hide what happened this time
    savingPhoto = true;
    renderAll();
    let wrong = '';
    try {
      await savePhoto(await squarePhoto(file));
      await applyFaces();
    } catch (err) {
      wrong = cap(API.why(err));
    }
    savingPhoto = false;
    renderAll();
    if (wrong) fault(wrong);
    else toast('Photo saved');
  });
  // Fresh balance and results whenever the account page is opened or the app is returned to
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && me && gate.hidden)
      refresh()
        .then(applyFaces)
        .then(loadBoard)
        .catch(() => {});
  });
  /* Called once the shared files are in, as ACTIONS is theirs. */
  function useAccount() {
    addActions('account', actions, name => actions[name]().catch(err => fault(cap(err.message))));
    const openAccount = ACTIONS.account;
    ACTIONS.account = () => {
      openSecs.clear();
      openAccount();
      refresh()
        .then(renderAll)
        .catch(() => {});
    };
    HOOKS.openAccount = () => ACTIONS.account();
  }

  (async () => {
    if (!window.isSecureContext) {
      location.replace('https://' + location.host + location.pathname);
      return;
    }
    // Arriving from the emailed sign-in link
    const hash = new URLSearchParams(location.hash.slice(1));
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    try {
      if (hash.get('refresh_token')) return await arrive(hash.get('refresh_token'));
      const signedIn = restore();
      // our own words: whatever is in the address could have been written by anyone
      if (hash.get('error') || hash.get('error_description')) {
        if (!signedIn) {
          show('email');
          return fail(new Error(STALE));
        }
      } else if (!signedIn) return show('email');
      await enter();
    } catch (e) {
      show('email');
      fail(e);
    }
  })();
})();
