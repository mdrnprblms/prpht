/* What someone has liked on For You, and the list of it. Kept on this phone, under their own account. */
import { API } from './api.js';
import { S } from './state.js';

export const LIKES = 'Likes';
/** @typedef {{ event: string, selection: string }} Pick */

const store = () => `prpht-likes:${API.signedInAs()}`;
let saved = [];
export function loadLikes() {
  try {
    saved = JSON.parse(localStorage.getItem(store()) || '[]');
  } catch {
    saved = [];
  }
  S.liked = new Set(saved.map(l => l.key));
}
/** An accumulator is the same one while it has the same selections. */
export const accaKey = legs => 'acca:' + legs.map(l => `${l.event}:${l.selection}`).join('|');
export const likes = () => saved;
export function toggleLike(like) {
  saved = saved.some(l => l.key === like.key) ? saved.filter(l => l.key !== like.key) : [like, ...saved].slice(0, 100);
  S.liked = new Set(saved.map(l => l.key));
  try {
    localStorage.setItem(store(), JSON.stringify(saved));
  } catch {}
}
