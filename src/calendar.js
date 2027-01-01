/* The fixtures page as a calendar: a month filling the screen, and the card for one day.
   Only draws. group-events.js says what is on, and group-actions.js what a tap does. */
import { I, KICK, esc } from './helpers.js';

const two = n => String(n).padStart(2, '0');
export const monthKey = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}`;
export const dayKey = d => `${monthKey(d)}-${two(d.getDate())}`;
/* "2026-12" or "2026-12-30", at the start of it on this phone's clock. */
export function fromKey(key) {
  const [y, m, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const shiftMonth = (key, by) => {
  const d = fromKey(key);
  return monthKey(new Date(d.getFullYear(), d.getMonth() + by, 1));
};
/* Whole weeks, Monday first, covering the month. */
export function monthDays(key) {
  const first = fromKey(key),
    y = first.getFullYear(),
    m = first.getMonth(),
    lead = (first.getDay() + 6) % 7,
    weeks = Math.ceil((lead + new Date(y, m + 1, 0).getDate()) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => new Date(y, m, 1 - lead + i));
}
const byDay = items => {
  const days = new Map();
  for (const item of [...items].sort((a, b) => +a.at - +b.at)) {
    const key = dayKey(item.at);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(item);
  }
  return days;
};
const long = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const KINDS = { own: 'Event', party: 'Watch party', bets: 'Friends have bet', follow: 'Your club', fixture: 'Fixture' };

/* `items` are { id, title, kind, at }. */
export function calendarHTML(month, items, today = new Date()) {
  const days = monthDays(month),
    on = byDay(items),
    weeks = days.length / 7,
    fits = weeks > 5 ? 3 : 4, // entries a day has room for
    now = dayKey(today);
  const cell = d => {
    const key = dayKey(d),
      list = on.get(key) || [],
      shown = list.length > fits ? list.slice(0, fits - 1) : list,
      label = `${long(d)}, ${list.length ? list.map(x => x.title).join(', ') : 'nothing on'}`;
    return `<button class="calday${monthKey(d) === month ? '' : ' out'}${key === now ? ' today' : ''}" data-key="${key}" data-act="group.day" data-v="${key}" aria-label="${esc(label)}"><span class="caln">${d.getDate()}</span>${shown
      .map(x => `<span class="calev ${x.kind}">${esc(x.title)}</span>`)
      .join(
        '',
      )}${list.length > shown.length ? `<span class="calmore">+${list.length - shown.length}</span>` : ''}</button>`;
  };
  const title = fromKey(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return `<div class="calbar"><h2 aria-live="polite">${title}</h2>
    <button class="caltoday" data-act="group.month" data-v="0">Today</button>
    <button class="calnav" data-act="group.month" data-v="-1" aria-label="Previous month">${I.chevL}</button>
    <button class="calnav" data-act="group.month" data-v="1" aria-label="Next month">${I.chevR}</button></div>
    <div class="caldow" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span>${d}</span>`).join('')}</div>
    <div class="calgrid vscroll">${days.map(cell).join('')}</div>`;
}
export function dayCardHTML(day, items, today = new Date()) {
  const date = fromKey(day),
    list = byDay(items).get(day) || [],
    rows = list
      .map(
        x =>
          `<button class="calrow" data-act="fx" data-id="${esc(x.id)}"><i class="${x.kind}"></i><span><b>${esc(x.title)}</b><small>${esc(KICK.label(x.at.toISOString()).split(' - ')[0])} · ${KINDS[x.kind]}</small></span></button>`,
      )
      .join('');
  return `<button class="mx-scrim" data-act="group.day" data-v="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(long(date))}">
    <h3>${esc(long(date))}</h3>${rows || '<p class="t13 sec">Nothing on this day.</p>'}
    ${day >= dayKey(today) ? `<button class="outline wide" data-act="group.newevent" data-v="${day}">Add an event on this day</button>` : ''}
    <button class="closebtn" data-act="group.day" data-v="">Close</button></div>`;
}
