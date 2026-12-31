/* Beta only: someone's name or picture, as a way to their profile. */
import { API } from './api.js';
import { S } from './state.js';
import { esc } from './helpers.js';
import { Social } from './server-social.js';

/** Whose name it is, where only a name is known: you, or the only one called that among these people, or your friends.
    @param {string} name @param {{ id: string, name: string }[]} [people] */
export function idOf(name, people = Social.box.friends) {
  if (name === 'You' || name === S.me) return API.signedInAs();
  const called = people.filter(f => f.name === name);
  return called.length === 1 ? called[0].id : null;
}
/** @param {string | null | undefined} id without one it is left as it was
    @param {string} html @param {string} name */
export const whoLink = (id, html, name) =>
  id
    ? `<button class="whol" data-act="profile.open" data-id="${esc(id)}" aria-label="${esc(name === 'You' ? 'Your profile' : `${name}’s profile`)}">${html}</button>`
    : html;
export const hostRow = (name, people) =>
  `<div class="rw"><span class="grow">Host</span><span class="val">${whoLink(idOf(name, people), esc(name), name)}</span></div>`;
