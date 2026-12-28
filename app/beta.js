/* Closed beta: real accounts, bets and games from Supabase. The demo at /app is unaffected.
   Friends, group bets and watch parties are in server-social.js and server-groups.js. */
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
  async function beforeJoining() {
    await useTrace(rpc).catch(() => {});
    nda = await rpc('current_nda');
    if (!nda) {
      show('none');
      return fail(new Error('Joining is not open yet. Try again later.'));
    }
    if (!nda.signed) {
      document.getElementById('nda-text').textContent = nda.body;
      return show('nda');
    }
    let code;
    try {
      code = localStorage.getItem('prpht-invite');
    } catch {}
    if (code) $f('join').elements.invite.value = code;
    show('join');
  }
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

  async function load() {
    const names = [
      'data',
      'rules',
      'games',
      'main',
      'server-games',
      'server-social',
      'liars',
      'stories',
      'server-groups',
      'foryou',
      'invites',
      'safer',
      'table',
      'minis',
      'duels',
      'quick',
      'solo',
      'back',
    ];
    // fetched together, run in order
    await Promise.all(
      names.map(
        name =>
          new Promise((ok, no) => {
            const s = document.createElement('script');
            s.src = `../app/${name}.js?v=446b0826`;
            s.onload = ok;
            s.onerror = () => no(new Error('Could not load the app. Reload to try again.'));
            s.async = false;
            s.dataset.late = '1';
            document.body.appendChild(s);
          }),
      ),
    );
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
  /* A square cut from the middle, small. Redrawing it also drops where it was taken. */
  async function square(file) {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const side = Math.min(image.width, image.height),
      canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(512, side);
    canvas
      .getContext('2d')
      .drawImage(
        image,
        (image.width - side) / 2,
        (image.height - side) / 2,
        side,
        side,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    return new Promise((ok, no) =>
      canvas.toBlob(b => (b ? ok(b) : no(new Error('That photo could not be read'))), 'image/jpeg', 0.85),
    );
  }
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
        : `<span class="av ini" style="width:132px;height:132px;font-size:52px">${me.display_name[0].replace(/[<&]/, '')}</span>`;
      preview.className = form.elements.frame.checked ? 'framed' : '';
      preview.style.cssText = 'width:144px;height:144px;display:inline-grid;place-items:center';
    };
    let url = null;
    draw();
    form.elements.file.onchange = async e => {
      error.textContent = '';
      try {
        blob = await square(e.target.files[0]);
        url = URL.createObjectURL(blob);
        draw(url);
      } catch {
        fail(new Error('That photo could not be read'));
      }
    };
    form.elements.frame.onchange = () => draw(url);
    show('photo');
    return new Promise(done => {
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
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest?.('[data-act="account"]')) openSecs.clear();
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
  }
  /* The app opened from the copy on this phone. Fetch today's, and stop showing it to anyone no longer allowed in. */
  let catchUp;
  const leave = () => {
    Saved.clear();
    location.reload();
  };
  async function start(saved) {
    await load();
    S.me = me.display_name;
    useRealBoard();
    const resume = useServerGames(rpc);
    social = useServerSocial(rpc, refresh);
    useLiarsDice({ rpc });
    const groups = useServerGroups(rpc, get, async () => {
      await refresh();
      renderBalances();
    });
    SHEETS.account.body = accountSheet; // replaces the demo's account page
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
    window.PICTURE_BUTTON = true;
    const table = useRouletteTable({ rpc });
    useMiniMenu({ openTable: table.open });
    const duels = useDuels({ rpc, refresh });
    const quick = useQuickGames({ rpc, refresh });
    useSolo({ rpc, refresh, duels, quick, table });
    const page = SHEETS.account.body; // every part has added its section by now
    SHEETS.account.body = (...args) => folded(page(...args));
    renderAll();
    useBack();
    returnToPlace();
    rpc('invite_for_message')
      .then(setInviteCode)
      .catch(() => {});
  }

  async function refresh() {
    [me, bets, record] = await Promise.all([rpc('my_account'), rpc('my_bets'), rpc('my_record').catch(() => null)]);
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
    const rows = await get(
      'events?select=id,title,home,away,commence_time,sports(title,sport),prices(selection,price)' +
        `&winner=is.null&voided=is.false&commence_time=gt.${new Date().toISOString()}&order=commence_time`,
    );
    events = {};
    const sports = {};
    for (const r of rows) {
      if (!r.prices.length) continue;
      const match = r.title || `${r.home} v ${r.away}`;
      events[r.id] = { match, starts: r.commence_time };
      const order = p => (p.selection === r.home ? 0 : p.selection === 'Draw' ? 1 : p.selection === r.away ? 2 : 3);
      const picks = [...r.prices]
        .sort((a, b) => order(a) - order(b) || a.price - b.price)
        .map(p => ({ label: p.selection, sel: { name: p.selection, odds: Number(p.price) } }));
      const g = (sports[r.sports.sport] ||= { sport: r.sports.sport, count: 0, leagues: [] });
      let l = g.leagues.find(x => x.league === r.sports.title);
      if (!l) g.leagues.push((l = { league: r.sports.title, events: [] }));
      l.events.push({
        fixture: { id: r.id, match, time: when(r.commence_time) },
        markets: [{ name: r.title ? 'Winner' : 'Match result', picks }],
      });
      g.count++;
    }
    S.board = Object.values(sports);
    // drop slip selections that have closed or changed price
    const live = new Set(rows.flatMap(r => r.prices.map(p => `${r.id}:${p.selection}:${Number(p.price)}`)));
    S.bets = S.bets.filter(b => live.has(`${b.matchId}:${b.selection}:${b.odds}`));
    renderAll();
  }

  function useRealBoard() {
    S.board = [];
    S.bets = [];
    const demoPlace = placeBet;
    // The demo's other pages still list made-up fixtures, which cannot be bet on here.
    placeBet = (fx, sel) => {
      if (!events[fx]) return fault('Betting on that has closed');
      slipKey = null;
      demoPlace(fx, sel);
      const b = S.bets.find(x => x.matchId === fx);
      if (b) b.match = events[fx].match;
      renderAll();
    };
    runSimulation = placeSlip; // the slip's main button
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
    const count = singles.filter(b => b.stake).length + !!acca;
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
      `<div class="rw stats"><div><b class="${net > 0 ? 'good' : net < 0 ? 'bad' : ''}">${net > 0 ? '+' : net < 0 ? '-' : ''}${money(Math.abs(net) / 100)}</b><span>Net</span></div><div><b>${won}–${lost}</b><span>Won–lost</span></div><div><b>${ratio}</b><span>Ratio</span></div></div>`,
      'Finished bets, games, head to head and group bets. Refunds and ties count neither way.',
    );
  }
  function accountSheet() {
    const rows = me.history
      .map(
        h => `<div class="rw hist"><div class="grow"><b>${esc(KINDS[h.kind] || h.kind)}</b><span style="display:block">${esc(h.memo || new Date(h.created_at).toLocaleDateString('en-GB'))}</span></div>
      <div class="r"><b class="${h.amount > 0 ? 'good' : 'bad'}">${h.amount > 0 ? '+' : '-'}${money(Math.abs(h.amount) / 100)}</b></div></div>`,
      )
      .join('');
    const seg = ['system', 'light', 'dark']
      .map(
        v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`,
      )
      .join('');
    const btn = (act, label, cls = '') => `<button class="rw ${cls}" data-beta="${act}">${label}</button>`;
    const betRows = bets
      .map(
        b => `<div class="rw hist"><div class="grow"><b>${esc(b.legs.map(l => l.selection).join(' / '))}</b><span style="display:block">${esc(b.legs.map(l => l.match).join(' / '))}</span></div>
      <div class="r"><b class="${b.status === 'won' ? 'good' : b.status === 'lost' ? 'bad' : ''}">${b.status === 'won' ? '+' + money(b.payout / 100) : money(b.stake / 100)}</b><span>${cap(b.status)}</span></div></div>`,
      )
      .join('');
    return `<div class="group" style="margin-top:16px"><div class="rw" style="padding:14px 16px">${avatar('You', 60)}<div><b style="font-size:1rem">${esc(me.display_name)}</b><small>@${esc(me.username)} · Member since ${new Date(me.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</small></div></div></div>
      ${
        faceList.length
          ? formSec(
              'Profile picture',
              `<label class="rw pick"><span style="color:var(--brand-text)">${mine().photo ? 'Change photo' : 'Add a photo'}</span><input type="file" accept="image/*" data-beta-photo aria-label="${mine().photo ? 'Change photo' : 'Add a photo'}"></label>` +
                (mine().photo ? btn('nophoto', 'Remove photo', 'destr') : '') +
                `<div class="rw"><div class="grow">Founding tester frame<small>For everyone testing the beta</small></div><button class="switch" role="switch" aria-checked="${!!mine().frame}" data-beta="frame" aria-label="Founding tester frame"></button></div>`,
            )
          : ''
      }
      ${formSec(
        'Balance',
        `<div class="rw" style="display:block"><div class="big js-bal">${money(S.balance)}</div></div>` +
          (me.balance < 100 ? btn('refill', 'Top up to £10') : ''),
        'Demo only. £ here is pretend money: nothing can be paid in or taken out. Bets, games, head to head and group bets are saved to your account. Messages are not end-to-end encrypted, and reported ones are read by an admin.',
      )}
      ${recordSection()}
      ${formSec('Your bets', betRows || '<div class="rw ter" style="font-size:.7647rem">No bets yet</div>')}
      ${formSec('Balance history', rows)}
      ${window.Install?.section() || ''}
      ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>`)}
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
          text: 'This removes your sign-in and profile and cannot be undone.',
          action: 'Delete account',
          destructive: true,
        }))
      )
        return;
      await rpc('delete_me');
      save(null);
      location.reload();
    },
  };
  document.addEventListener('change', async e => {
    if (!e.target.matches?.('[data-beta-photo]') || !e.target.files[0]) return;
    try {
      await savePhoto(await square(e.target.files[0]));
      await applyFaces();
      renderAll();
      toast('Photo saved');
    } catch (err) {
      fault(cap(err.message));
    }
  });
  // Fresh balance and results whenever the account page is opened or the app is returned to
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && me && gate.hidden)
      refresh()
        .then(applyFaces)
        .then(loadBoard)
        .catch(() => {});
  });
  document.addEventListener('click', e => {
    if (me && gate.hidden && e.target.closest('[data-act="account"]'))
      refresh()
        .then(renderAll)
        .catch(() => {});
    const b = e.target.closest('[data-beta]');
    if (b) actions[b.dataset.beta]().catch(err => fault(cap(err.message)));
  });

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
