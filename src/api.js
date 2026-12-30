/* Shared by the beta app and the admin page: sign-in session and database calls. */
import { BRAND } from './brand.js';

export const API = (() => {
  const { server: URL_, key: KEY } = BRAND;
  const STORE = 'prpht-session';
  let session = null;

  const save = s => {
    session = s && {
      access: s.access_token,
      refresh: s.refresh_token,
      expires: Date.now() + (s.expires_in - 60) * 1000,
    };
    try {
      s ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE);
    } catch {}
  };
  const restore = () => {
    try {
      session = JSON.parse(localStorage.getItem(STORE));
    } catch {}
    return !!session;
  };

  /* A request with no answer is given up on, and counts as no connection, so no button waits for ever. */
  async function reach(url, options, ms) {
    const stop = new AbortController(),
      timer = setTimeout(() => stop.abort(), ms);
    try {
      return await fetch(url, { ...options, signal: stop.signal });
    } catch (e) {
      throw e.name === 'AbortError' ? new TypeError('No answer from the server') : e;
    } finally {
      clearTimeout(timer);
    }
  }
  async function request(method, path, body, token) {
    const res = await reach(
      URL_ + path,
      {
        method,
        headers: {
          apikey: KEY,
          'Content-Type': 'application/json',
          ...(token && { Authorization: 'Bearer ' + token }),
        },
        body: method === 'GET' ? undefined : JSON.stringify(body || {}),
      },
      20000,
    );
    const text = await res.text(),
      data = text ? JSON.parse(text) : null;
    if (data?.error_code === 'captcha_failed')
      throw new Error('We could not check that you are a person. Reload the page and try again.');
    if (!res.ok)
      throw Object.assign(
        new Error(data?.message || data?.msg || data?.error_description || 'Something went wrong. Try again.'),
        { status: res.status },
      );
    return data;
  }
  const call = (path, body, token) => request('POST', path, body, token);
  let renewing = null; // several requests at once share one renewal
  async function renew() {
    try {
      save(await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh }));
    } catch (e) {
      if (e.status >= 400 && e.status < 500) save(null);
      throw e;
    }
  }
  async function token() {
    if (session && Date.now() > session.expires)
      await (renewing ||= renew().finally(() => {
        renewing = null;
      }));
    return session?.access;
  }
  /* Who is signed in, without asking the server. */
  const signedInAs = () => {
    try {
      return JSON.parse(atob(session.access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
    } catch {
      return null;
    }
  };
  const rpc = async (fn, args) => call('/rest/v1/rpc/' + fn, args, await token());
  /* Asks once more if the reply was lost. Only for calls that carry a key or a step, so nothing happens twice. */
  async function sure(fn, args) {
    try {
      return await API.rpc(fn, args);
    } catch (e) {
      if (!(e instanceof TypeError)) throw e;
      await new Promise(r => setTimeout(r, 800));
      return API.rpc(fn, args);
    }
  }
  /* What to tell the person when a call fails. */
  const why = (e, broke = 'Not enough balance') =>
    e instanceof TypeError
      ? 'No connection. Try again.'
      : /insufficient/.test(e.message)
        ? broke
        : e.message.charAt(0).toUpperCase() + e.message.slice(1);
  const get = async path => request('GET', '/rest/v1/' + path, null, await token());
  const userId = async () => JSON.parse(atob((await token()).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub;
  /* Paths come from other members, and the request carries this member's sign-in: only "folder/file.ext" may go in
     the address, never "../" or anything escaped. The database keeps the same rule (0072). */
  const plain = path => {
    if (!/^[\w-]+\/[\w-]+\.\w+$/.test(path)) throw new Error('That file is not available');
    return path;
  };
  /* Group bet clips live in a private bucket: upload into your own folder, watch through a short-lived address. */
  async function upload(path, file, bucket = 'clips') {
    const res = await reach(
      URL_ + '/storage/v1/object/' + bucket + '/' + plain(path),
      {
        method: 'POST',
        body: file,
        headers: { apikey: KEY, Authorization: 'Bearer ' + (await token()), 'Content-Type': file.type },
      },
      180000, // a group bet clip can be 25 MB
    );
    if (!res.ok) {
      const said = (await res.json().catch(() => null))?.message || '';
      // the database allows so many a day; the storage service words that as a broken rule
      throw new Error(
        /row-level security/.test(said)
          ? 'That is enough uploads for today. Try again tomorrow.'
          : said || 'The upload did not work',
      );
    }
  }
  const signed = async (path, bucket = 'clips') =>
    URL_ +
    '/storage/v1' +
    (await call('/storage/v1/object/sign/' + bucket + '/' + plain(path), { expiresIn: 3600 }, await token())).signedURL;
  return { save, restore, call, token, rpc, sure, why, get, userId, signedInAs, upload, signed };
})();
