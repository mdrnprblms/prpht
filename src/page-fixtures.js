/* The Fixtures page: the run-in map. */
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, KICK, esc } from './helpers.js';
import { avatar } from './page-foryou.js';

/* ===== Fixtures: the run-in map ===== */
const MAP = { sp: 220, pb: 152, pt: 84, amp: 25 };
/* Larger text needs more room between fixtures, as does a narrow phone where names take more lines, and a straighter path so names stay on screen. */
function sizeMap() {
  const k = Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 17);
  Object.assign(MAP, {
    sp: 220 + 180 * (k - 1) + (innerWidth < 350 ? 30 : 0),
    pb: 152 + 90 * (k - 1),
    amp: Math.max(0, 25 - 20 * (k - 1)),
  });
}
/* The string the fixtures are threaded on, through their points from the bottom up. x is in hundredths of the width. */
export const stringPath = pts =>
  pts
    .map((pt, i) => {
      if (!i) return `M ${pt.x} ${pt.y}`;
      const pv = pts[i - 1],
        k = (pv.y - pt.y) * 0.45;
      return `C ${pv.x} ${pv.y - k}, ${pt.x} ${pt.y + k}, ${pt.x} ${pt.y}`;
    })
    .join(' ');
HOOKS.mapNode = function mapNode(pt) {
  const r = pt.row,
    people = [...new Set(r.bets.map(b => b.who))].slice(0, 5),
    isNext = pt.i === 0,
    party = S.parties[r.id],
    open = S.expanded === r.id,
    RING = 46;
  const avs = people
    .map((w, k) => {
      const ang = ((-140 + k * (260 / Math.max(1, people.length - 1))) * Math.PI) / 180;
      return `<span class="ringav" style="transform:translate(calc(-50% + ${(Math.cos(ang) * RING).toFixed(1)}px),calc(-50% + ${(Math.sin(ang) * RING).toFixed(1)}px))">${avatar(w, 24)}</span>`;
    })
    .join('');
  return `<div class="node" data-key="${r.id}" style="left:${pt.x}%;top:${pt.y}px"><button data-act="fx" data-id="${esc(r.id)}" aria-expanded="${open}" aria-label="${esc(r.match)}, ${r.bets.length} bets">
    <span class="orb">${isNext ? '<span class="pulse"></span>' : ''}<span class="ring ${open ? 'open' : ''}"></span><span class="glow"></span>
    <span class="orbl"><b>${r.bets.length}</b><small>${r.bets.length === 1 ? 'bet' : 'bets'}</small></span>${avs}</span>
    <span class="nl"><i class="${isNext ? 'nx' : ''}">${isNext ? 'Next up' : esc(KICK.label(r.info.time))}</i><b>${esc(r.match)}</b>${party ? '<em>● Watch party</em>' : ''}</span></button></div>`;
};
/* One rule per day with fixtures; heavier when the week or month turns over. */
function mapRules(pts, mapH) {
  if (pts[0]?.row.members) return ''; // gathered circles carry their own dates
  let prev = null;
  const week = d => {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    return m.toDateString();
  };
  return pts
    .map((p, i) => {
      const day = KICK.date(p.row.info.time);
      if (!day || (prev && prev.toDateString() === day.toDateString())) return '';
      const kind = !prev
        ? 'day'
        : prev.getMonth() !== day.getMonth()
          ? 'month'
          : week(prev) !== week(day)
            ? 'week'
            : 'day';
      prev = day;
      const stamp = KICK.stamp(day).toUpperCase(),
        diff = KICK.dayDiff(day);
      const text = diff === 0 ? `TODAY · ${stamp}` : diff === 1 ? `TOMORROW · ${stamp}` : stamp;
      const label =
        kind === 'week'
          ? `WEEK OF ${text}`
          : kind === 'month'
            ? `<b>${day.toLocaleDateString('en-GB', { month: 'long' }).toUpperCase()}</b>${text}`
            : text;
      const y = i === 0 ? mapH - 46 : (p.y + pts[i - 1].y) / 2;
      return `<div class="rule ${kind}" data-key="rule-${p.row.id}" style="top:${y}px"><i></i><span>${label}</span><i></i></div>`;
    })
    .join('');
}
HOOKS.pageFixtures = function pageFixtures() {
  sizeMap();
  const rows = HOOKS.clusters(),
    n = rows.length,
    mapH = MAP.pb + MAP.pt + Math.max(0, n - 1) * MAP.sp;
  const pts = rows.map((r, i) => ({
    x: 50 + MAP.amp * Math.sin(i * 1.05 + 0.5),
    y: mapH - MAP.pb - i * MAP.sp,
    row: r,
    i,
  }));
  const d = stringPath(pts);
  const open = HOOKS.mapExpanded(rows);
  return `<div class="fill vscroll" id="fixscroll" ${open ? 'inert' : ''}><div class="map" style="height:${mapH}px">
      <svg viewBox="0 0 100 ${mapH}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" class="t1"/><path d="${d}" class="t2"/></svg>
      ${mapRules(pts, mapH)}${pts.map(HOOKS.mapNode).join('')}</div>
      ${HOOKS.mapHint()}</div>${open}`;
};
let anchored = false;
export function anchorAgain() {
  anchored = false;
  anchorMap();
}
export function anchorMap() {
  const f = $('#fixscroll');
  if (!f || anchored) return;
  f.scrollTop = f.scrollHeight;
  if (S.page === 2) anchored = true;
}
