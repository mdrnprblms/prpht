/* The Fixtures page: the run-in map. */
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
function mapNode(pt) {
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
}
/* One rule per day with fixtures; heavier when the week or month turns over. */
function mapRules(pts, mapH) {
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
function mapExpanded(rows) {
  const r = rows.find(p => p.id === S.expanded);
  if (!r) return '';
  const party = S.parties[r.id],
    youIn = party && party.going.includes('You');
  const partyHTML = party
    ? `<div class="party"><small>Watch party</small><b>${esc(party.where)}</b><span>${esc(party.when)} · ${party.going.length} going</span>
        <div class="two"><button class="${youIn ? 'ghost' : 'solid'}" data-act="going" data-id="${esc(r.id)}">${youIn ? "You're going" : "I'm in"}</button><button class="ghost" data-act="partychat" data-id="${esc(r.id)}">Group chat</button></div></div>`
    : `<button class="outline wide" data-act="organise" data-id="${esc(r.id)}">Organise watch party</button>`;
  const bets = r.bets.length
    ? `<div class="mxbets">${r.bets
        .map(b => {
          const on = isPlaced(b.matchId, b.selection);
          return `<div class="fb">${avatar(b.who, 24)}<div class="m"><b>${esc(b.who)} · ${esc(b.selection)}</b><span>${esc(b.line)}</span></div>
      <b class="good" style="font-size:.6471rem">${frac(b.odds)}</b><button class="mini ${on ? 'done' : ''}" data-act="copy" data-i="${b.idx}">${on ? 'Copied' : 'Copy'}</button></div>`;
        })
        .join('')}</div>`
    : `<p class="sec" style="font-size:.7059rem">No bets from your friends yet</p>`;
  return `<button class="mx-scrim" data-act="fx" data-id="" aria-label="Close"></button><div class="mx-card" role="dialog" aria-label="${esc(r.match)}">
    <div class="mxh"><span>${esc(r.info.league)}</span><span class="bt">${esc(KICK.label(r.info.time))}</span></div><h3>${esc(r.match)}</h3>${partyHTML}${bets}
    <button class="calbtn" data-act="calendar" data-id="${esc(r.id)}">${I.cal}Add to calendar</button>
    <button class="closebtn" data-act="fx" data-id="">Close</button></div>`;
}
function pageFixtures() {
  sizeMap();
  const rows = clusters(),
    n = rows.length,
    mapH = MAP.pb + MAP.pt + Math.max(0, n - 1) * MAP.sp;
  const pts = rows.map((r, i) => ({
    x: 50 + MAP.amp * Math.sin(i * 1.05 + 0.5),
    y: mapH - MAP.pb - i * MAP.sp,
    row: r,
    i,
  }));
  let d = '';
  pts.forEach((pt, i) => {
    if (!i) {
      d += `M ${pt.x} ${pt.y}`;
      return;
    }
    const pv = pts[i - 1],
      k = MAP.sp * 0.45;
    d += ` C ${pv.x} ${pv.y - k}, ${pt.x} ${pt.y + k}, ${pt.x} ${pt.y}`;
  });
  const open = mapExpanded(rows);
  return `<div class="vscroll" id="fixscroll" style="flex:1" ${open ? 'inert' : ''}><div class="map" style="height:${mapH}px">
      <svg viewBox="0 0 100 ${mapH}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" class="t1"/><path d="${d}" class="t2"/></svg>
      ${mapRules(pts, mapH)}${pts.map(mapNode).join('')}</div>
      <button class="hint" data-act="custombet">${I.pluscirc}Add a custom bet to create a private event</button></div>${open}`;
}
let anchored = false;
function anchorMap() {
  const f = $('#fixscroll');
  if (!f || anchored) return;
  f.scrollTop = f.scrollHeight;
  if (S.page === 2) anchored = true;
}
