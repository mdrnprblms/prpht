/* Closed beta: real accounts and balance from Supabase. The demo at /app is unaffected.
   Bets and games still run on the device; they move to the server in later milestones. */
(() => {
  const URL_ = 'https://wlobgdezxpixbnhfzhcz.supabase.co';
  const KEY = 'sb_publishable_DeFWKS_UUJxZG1umUex0bQ_2NG2bN06';   // public by design; the database enforces access
  const STORE = 'prpht-session';
  const gate = document.getElementById('login');
  const $f = name => gate.querySelector(`form[data-step="${name}"]`);
  const error = gate.querySelector('[role=alert]');
  let session = null, me = null, email = '';

  const save = s => {
    session = s && { access: s.access_token, refresh: s.refresh_token, expires: Date.now() + (s.expires_in - 60) * 1000 };
    try { s ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch {}
  };

  async function call(path, body, token){
    const res = await fetch(URL_ + path, { method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body || {}) });
    const text = await res.text(), data = text ? JSON.parse(text) : null;
    if (!res.ok) throw Object.assign(new Error(data?.message || data?.msg || data?.error_description || 'Something went wrong. Try again.'), { status: res.status });
    return data;
  }
  async function token(){
    if (session && Date.now() > session.expires){
      try { save(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh })); }
      catch (e){ if (e.status >= 400 && e.status < 500) save(null); throw e; }
    }
    return session?.access;
  }
  const rpc = async (fn, args) => call('/rest/v1/rpc/' + fn, args, await token());

  function show(step){
    gate.hidden = false;
    gate.querySelectorAll('form').forEach(f => f.hidden = f.dataset.step !== step);
    $f(step)?.querySelector('input')?.focus();
  }
  const fail = e => { error.textContent = e.message; };

  function onSubmit(name, fn){
    $f(name).addEventListener('submit', async e => {
      e.preventDefault(); error.textContent = '';
      const button = e.target.querySelector('button[type=submit]'); button.disabled = true;
      try { await fn(e.target.elements); } catch (err){ fail(err); }
      button.disabled = false;
    });
  }
  onSubmit('email', async f => {
    email = f.email.value.trim();
    await call('/auth/v1/otp?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email, create_user: true });
    show('code');
  });
  onSubmit('code', async f => {
    save(await call('/auth/v1/verify', { type: 'email', email, token: f.code.value.trim() }));
    await enter();
  });
  onSubmit('join', async f => {
    await rpc('join_beta', { p_code: f.invite.value, p_username: f.username.value, p_display: f.display.value, p_born: f.born.value });
    await enter();
  });
  gate.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { save(null); error.textContent = ''; show('email'); }));

  async function load(){
    for (const name of ['data', 'rules', 'games', 'main']) await new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = `../app/${name}.js`; s.onload = ok; s.onerror = () => no(new Error('Could not load the app. Reload to try again.'));
      document.body.appendChild(s);
    });
  }

  async function enter(){
    me = await rpc('my_account');
    if (!me) return show('join');
    if (me.suspended){ show('none'); return fail(new Error('This account is suspended.')); }
    await rpc('claim_allowance'); me = await rpc('my_account');
    gate.hidden = true;
    document.querySelector('.stage').hidden = false;
    await load();
    S.balance = me.balance / 100;
    SHEETS.account.body = accountSheet;   // replaces the demo's account page
    renderAll();
  }

  const KINDS = { welcome: 'Welcome credit', allowance: 'Weekly credit', refill: 'Top-up', adjustment: 'Adjustment' };
  function accountSheet(){
    const rows = me.history.map(h => `<div class="rw hist"><div class="grow"><b>${esc(KINDS[h.kind] || h.kind)}</b><span style="display:block">${esc(h.memo || new Date(h.created_at).toLocaleDateString('en-GB'))}</span></div>
      <div class="r"><b class="${h.amount > 0 ? 'good' : 'bad'}">${h.amount > 0 ? '+' : '-'}${money(Math.abs(h.amount) / 100)}</b></div></div>`).join('');
    const seg = ['system', 'light', 'dark'].map(v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`).join('');
    const btn = (act, label, cls = '') => `<button class="rw ${cls}" data-beta="${act}">${label}</button>`;
    return `<div class="group" style="margin-top:16px"><div class="rw" style="padding:14px 16px">${disc(me.display_name.slice(0, 2).toUpperCase(), '#A6BE47', 54)}<div><b style="font-size:17px">${esc(me.display_name)}</b><small>@${esc(me.username)} · Member since ${new Date(me.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</small></div></div></div>
      ${formSec('Balance', `<div class="rw" style="display:block"><div class="big js-bal">${money(S.balance)}</div></div>` + (me.balance < 100 ? btn('refill', 'Top up to £10') : ''),
        'Demo only. £ here is pretend money: nothing can be paid in or taken out. Bets and games are not saved to your account yet, so this returns to your saved balance when you reload.')}
      ${formSec('Saved history', rows)}
      ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>`)}
      ${me.admin ? formSec('Admin', btn('invite', 'Create an invite code')) : ''}
      ${formSec('Account', btn('export', 'Download my data') + btn('signout', 'Sign out') + btn('delete', 'Delete account', 'destr'))}`;
  }

  const actions = {
    async refill(){ await rpc('refill'); me = await rpc('my_account'); S.balance = me.balance / 100; renderAll(); },
    async invite(){ const code = await rpc('create_invite'); prompt('Invite code. Each one works once.', code); },
    async export(){
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(await rpc('export_me'), null, 2)], { type: 'application/json' }));
      a.download = 'prpht-my-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    async signout(){ try { await call('/auth/v1/logout?scope=global', {}, await token()); } catch {} save(null); location.reload(); },
    async delete(){
      if (!confirm('Delete your account? This removes your sign-in and profile and cannot be undone.')) return;
      await rpc('delete_me'); save(null); location.reload();
    }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-beta]');
    if (b) actions[b.dataset.beta]().catch(err => toast(err.message));
  });

  (async () => {
    if (!window.isSecureContext){ location.replace('https://' + location.host + location.pathname); return; }
    // Arriving from the emailed sign-in link
    const hash = new URLSearchParams(location.hash.slice(1));
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    if (hash.get('access_token')) save({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token'), expires_in: +hash.get('expires_in') || 3600 });
    else try { session = JSON.parse(localStorage.getItem(STORE)); } catch {}
    if (hash.get('error_description')){ show('email'); return fail(new Error(hash.get('error_description'))); }
    if (!session) return show('email');
    try { await enter(); } catch (e){ show('email'); fail(e); }
  })();
})();
