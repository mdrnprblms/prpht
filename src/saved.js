/* Opens the app from what it last showed on this phone, then brings it up to date.
   While the saved copy is on screen, anything that changes something waits for the live figures.
   Kept only on this phone, for one person, and cleared on signing out. Private messages are left out. */
import { API } from './api.js';

export const Saved = (() => {
  const STORE = 'prpht-saved',
    SHAPE = 1,
    WEEK = 6048e5;
  const READS = new Set([
    'my_account',
    'my_bets',
    'my_record',
    'faces',
    'inbox',
    'my_groups',
    'my_follows', // asked during the refresh that makes the app live, so it must not wait for it
    'friends_bets',
    'stories_feed',
    'safer_play',
  ]);
  // these never wait: they are part of opening, only read, or only write to the record of use
  const FREE = new Set([
    'open_rounds',
    'thread',
    'sweep_view',
    'party_view',
    'trace',
    'claim_allowance',
    'current_nda',
    'invite_for_message',
    'message_privacy', // part of the refresh that makes the app live: waiting here would wait on itself
    'name_prompt',
    'profile',
    'bets_to_post',
    'push_subscribe',
  ]);
  const { rpc, get, save } = API;
  let copy = null,
    replaying = false,
    live = true,
    gate = null,
    timer = 0,
    refresh = null;

  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(STORE));
    } catch {
      return null;
    }
  };
  function write() {
    clearTimeout(timer);
    timer = 0;
    if (!copy) return;
    copy.at = Date.now();
    try {
      localStorage.setItem(STORE, JSON.stringify(copy));
    } catch {
      try {
        localStorage.removeItem(STORE);
      } catch {}
    } // full: go without
  }
  function clear() {
    clearTimeout(timer);
    timer = 0;
    copy = null;
    try {
      localStorage.removeItem(STORE);
    } catch {}
  }
  const tidy = { inbox: v => ({ ...v, friends: v.friends.map(f => ({ ...f, body: '' })) }) };
  function keep(name, value) {
    if (!copy || value == null) return;
    copy.data[name] = tidy[name] ? tidy[name](value) : value;
    if (!timer) timer = setTimeout(write, 1500);
  }
  const keepRead = (name, value) => READS.has(name) && keep(name, value);
  // the time in a fixtures request changes with every call
  const plain = path => path.replace(/gt\.[^&]+/, 'gt.now');
  const upcoming = rows => rows.filter(r => !r.commence_time || +new Date(r.commence_time) > Date.now());
  const twin = v => structuredClone(v);

  API.rpc = async (fn, args) => {
    if (fn === 'trace' && args?.p_what === 'open' && replaying && copy.data.mark) {
      rpc(fn, args)
        .then(mark => keep('mark', mark))
        .catch(() => {}); // still recorded, without holding up the screen
      return copy.data.mark;
    }
    if (READS.has(fn)) {
      if (replaying) return twin(copy.data[fn] ?? null);
      const value = await rpc(fn, args);
      keep(fn, value);
      return value;
    }
    if (replaying && fn === 'open_rounds') return []; // asked for again once live
    if (!FREE.has(fn) && !live) await ready();
    const value = await rpc(fn, args);
    if (fn === 'trace' && args?.p_what === 'open') keep('mark', value);
    return value;
  };
  API.get = async path => {
    const name = plain(path);
    if (replaying && copy.data[name]) return upcoming(twin(copy.data[name]));
    const value = await get(path);
    if (!name.includes('=in.(')) keep(name, value); // a look-up of particular rows is not needed to open
    return value;
  };
  API.save = s => {
    if (!s) clear();
    save(s);
  };

  /* Is there a copy for the person signed in, complete enough to open from? */
  async function begin(user) {
    copy = read();
    const has = k => copy.data[k] != null;
    const usable =
      copy &&
      copy.shape === SHAPE &&
      copy.user === user &&
      Date.now() - copy.at < WEEK &&
      [...READS].every(has) &&
      has('mark') &&
      Object.keys(copy.data).filter(k => k.startsWith('events?')).length > 1;
    if (!usable) copy = { shape: SHAPE, user, at: 0, data: {} };
    replaying = usable;
    live = !usable;
    document.documentElement.classList.toggle('saved', !live);
    return usable;
  }
  /* The saved screens are up. `update` fetches the live ones; it is tried again until it works. */
  function end(update) {
    replaying = false;
    refresh = update;
    ready().catch(() => {});
  }
  function ready() {
    if (live) return Promise.resolve();
    if (!refresh) return Promise.reject(new TypeError('Not ready'));
    return (gate ||= refresh()
      .then(() => {
        live = true;
        document.documentElement.classList.remove('saved');
      })
      .finally(() => {
        gate = null;
      }));
  }
  const again = () => {
    if (!live && refresh && !document.hidden) ready().catch(() => {});
  };
  addEventListener('online', again);
  document.addEventListener('visibilitychange', again);
  setInterval(again, 8000);
  addEventListener('pagehide', () => {
    if (timer) write();
  });
  return {
    begin,
    end,
    ready,
    clear,
    keep,
    keepRead,
    get live() {
      return live;
    },
    peek: name => copy?.data[name],
  };
})();
