/* What someone has liked on For You, and the list of it. Kept by the server under their own account, with a copy on this
   phone so the hearts are right at once. A like made without a connection is sent the next time there is one. */
import { API } from './api.js';
import { S } from './state.js';

export const LIKES = 'Likes';
/** @typedef {{ event: string, selection: string }} Pick */

const store = () => `prpht-likes:${API.signedInAs()}`;
let saved = [],
  unsent = [], // { like, on }, oldest first
  sending = null;

function keep() {
  S.liked = new Set(saved.map(l => l.key));
  try {
    localStorage.setItem(store(), JSON.stringify({ saved, unsent }));
  } catch {}
}
export function loadLikes() {
  let had = null;
  try {
    had = JSON.parse(localStorage.getItem(store()));
  } catch {}
  // before the server kept them this was only a list, newest first
  if (Array.isArray(had)) had = { saved: had, unsent: had.map(like => ({ like, on: true })).reverse() };
  ({ saved, unsent } = had || { saved: [], unsent: [] });
  S.liked = new Set(saved.map(l => l.key));
}
/** An accumulator is the same one while it has the same selections. */
export const accaKey = legs => 'acca:' + legs.map(l => `${l.event}:${l.selection}`).join('|');
export const likes = () => saved;
export function toggleLike(like) {
  const on = !saved.some(l => l.key === like.key);
  saved = on ? [like, ...saved].slice(0, 100) : saved.filter(l => l.key !== like.key);
  unsent.push({ like, on });
  keep();
  syncLikes().catch(() => {});
}
/** Sends what is waiting, then takes the server's list. One at a time, in order. */
export function syncLikes() {
  return (sending ||= (async () => {
    let list;
    do {
      while (unsent.length) {
        const { like, on } = unsent[0];
        try {
          await API.rpc('set_like', { p_bet: like, p_on: on });
        } catch (e) {
          if (e instanceof TypeError || e.status === 401 || e.status >= 500) throw e; // still to be sent
        }
        unsent.shift();
        keep();
      }
      list = await API.rpc('my_likes');
    } while (unsent.length); // liked something else meanwhile
    saved = list;
    keep();
  })().finally(() => {
    sending = null;
  }));
}
