/* Beta only: what's new on the server. Each screen says what it needs and how often; one request asks for all of it together,
   says what is already here, and is sent only what has changed (whats_new in the database). Nothing else should ask on a timer
   for something other people can change. */
import { API } from './api.js';
import { Saved } from './saved.js';

const TICK = 4000,
  IDLE = 120000; // untouched for this long, the slower parts are asked for half as often

/** @type {Map<string, NewsPart>} */
const parts = new Map();
let turn = 0, // goes up when this app reads or changes something, so an answer from before that is dropped
  asking = false,
  touched = Date.now();

export const News = {
  /* `name` is the database function that gives the whole part.
     every: how often it is wanted now, in milliseconds, or 0 for not at all
     id: for a part about one thing, which one
     take: what to do with it when it has changed. Returning false means it could not be used, so it will be sent again
     after: called each time it was asked about, whether or not it had changed */
  part(name, part) {
    parts.set(name, { every: () => 0, take: () => {}, after: () => {}, hash: null, had: undefined, at: 0, ...part });
  },
  /* Asks for whatever is due, or for everything wanted if `all`. */
  async ask(all = false) {
    if (asking || document.hidden) return;
    const now = Date.now(),
      idle = now - touched > IDLE,
      due = [];
    for (const [name, p] of parts) {
      const often = p.every();
      if (!often) continue;
      const gap = idle && often > TICK ? often * 2 : often,
        id = p.id?.();
      if (p.id && id == null) continue;
      if (id !== p.had) Object.assign(p, { had: id, hash: null, at: 0 });
      if (all || now - p.at > gap - TICK / 2) due.push([name, p, id]);
    }
    if (!due.length) return;
    asking = true;
    const from = turn;
    try {
      const news = await API.rpc('whats_new', {
        p_want: Object.fromEntries(due.map(([name, p, id]) => [name, { seen: p.hash, ...(p.id && { id }) }])),
      });
      if (from !== turn) {
        for (const [, p] of due) p.at = 0; // out of date already: asked again on the next tick
        return;
      }
      for (const [name, p, id] of due) {
        p.at = now;
        const { hash, data } = news[name] || {};
        if (hash && (!p.id || p.id() === id) && (await p.take(data)) !== false) {
          p.hash = hash;
          Saved.keepRead(name, data);
        }
        await p.after(!!hash);
      }
    } finally {
      asking = false;
    }
  },
};

export function useNews() {
  const { rpc } = API;
  // reads by the server's own clock, or only written to the record of use: they change nothing on screen
  const QUIET = new Set(['whats_new', 'crash_check', 'omens_view', 'trace']);
  API.rpc = async (fn, args) => {
    if (QUIET.has(fn)) return rpc(fn, args);
    turn++;
    const part = parts.get(fn);
    if (part) part.hash = null;
    try {
      return await rpc(fn, args);
    } finally {
      turn++;
    }
  };
  const quietly = all => News.ask(all).catch(() => {}); // no connection: the next one will do
  setInterval(() => quietly(false), TICK);
  document.addEventListener('visibilitychange', () => {
    touched = Date.now();
    quietly(true);
  });
  for (const type of ['pointerdown', 'keydown', 'scroll'])
    document.addEventListener(type, () => (touched = Date.now()), { capture: true, passive: true });
}
