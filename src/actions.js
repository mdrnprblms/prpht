/* What people can do to a bet slip, and adding to the calendar. */
import { BRAND } from './brand.js';
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { KICK } from './helpers.js';
import { toast } from './dialogs.js';
import { renderAll } from './pages.js';
import { closeSheet } from './sheets.js';

HOOKS.placeBet = function placeBet(fx, sel) {
  if (S.simulating) return toast('Simulation in progress');
  if (S.settled) startNewSlip();
  const id = `${fx}:${sel.name}`;
  if (S.bets.some(b => b.id === id)) {
    S.bets = S.bets.filter(b => b.id !== id);
    return renderAll();
  }
  S.bets = S.bets.filter(b => b.matchId !== fx);
  S.bets.push({
    id,
    matchId: fx,
    selection: sel.name,
    match: HOOKS.fixture(fx)?.match || '',
    odds: sel.odds,
    stake: null,
    outcome: null,
  });
  renderAll();
};
function startNewSlip() {
  if (S.simulating) return;
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
}
export function clearSlip() {
  if (S.simulating) return;
  startNewSlip();
  if (S.sheet?.type === 'slip') closeSheet();
  renderAll();
}
export function removeBet(id) {
  if (S.simulating) return;
  if (S.settled) startNewSlip();
  else S.bets = S.bets.filter(b => b.id !== id);
  renderAll();
}

export function normalisePhone(raw) {
  const digits = String(raw)
    .replace(/[^\d+]/g, '')
    .replace(/(?!^)\+/g, '');
  let bare = digits.replace(/^\+/, '');
  if (bare.length < 10 || bare.length > 13) return null;
  if (bare[0] === '0') bare = '44' + bare.slice(1);
  return bare;
}

export function addToCalendar(id) {
  const row = HOOKS.clusters().find(r => r.id === id);
  if (!row) return;
  const start = KICK.date(row.info.time) || new Date(Date.now() + 36e5),
    end = new Date(+start + 72e5);
  const at = d =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
  const title = (row.match + (S.parties[id] && !S.parties[id].own ? ' — watch party' : '')).replace(
    /([,;\\])/g,
    '\\$1',
  );
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//prpht//demo//EN',
    'BEGIN:VEVENT',
    `UID:${id}-${+start}@${BRAND.site}`,
    `DTSTAMP:${at(new Date())}`,
    `DTSTART:${at(start)}`,
    `DTEND:${at(end)}`,
    `SUMMARY:${title}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `prpht-${id}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Calendar file downloaded');
}
export function setTheme(v) {
  S.theme = v;
  if (v === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = v;
  try {
    localStorage.setItem('prpht-theme', v);
  } catch {}
}
