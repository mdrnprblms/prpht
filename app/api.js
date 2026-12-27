/* Shared by the beta app and the admin page: sign-in session and database calls. */
const API = (() => {
  const URL_ = 'https://wlobgdezxpixbnhfzhcz.supabase.co';
  const KEY = 'sb_publishable_DeFWKS_UUJxZG1umUex0bQ_2NG2bN06';   // public by design; the database enforces access
  const STORE = 'prpht-session';
  let session = null;

  const save = s => {
    session = s && { access: s.access_token, refresh: s.refresh_token, expires: Date.now() + (s.expires_in - 60) * 1000 };
    try { s ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch {}
  };
  const restore = () => { try { session = JSON.parse(localStorage.getItem(STORE)); } catch {} return !!session; };

  async function request(method, path, body, token){
    const res = await fetch(URL_ + path, { method,
      headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
    const text = await res.text(), data = text ? JSON.parse(text) : null;
    if (!res.ok) throw Object.assign(new Error(data?.message || data?.msg || data?.error_description || 'Something went wrong. Try again.'), { status: res.status });
    return data;
  }
  const call = (path, body, token) => request('POST', path, body, token);
  async function token(){
    if (session && Date.now() > session.expires){
      try { save(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh })); }
      catch (e){ if (e.status >= 400 && e.status < 500) save(null); throw e; }
    }
    return session?.access;
  }
  const rpc = async (fn, args) => call('/rest/v1/rpc/' + fn, args, await token());
  const get = async path => request('GET', '/rest/v1/' + path, null, await token());
  return { save, restore, call, token, rpc, get };
})();
