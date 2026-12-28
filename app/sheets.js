/* Everything that slides up from the bottom. */
/* ===== Sheets ===== */
const formSec = (h, body, f) =>
  `${h ? `<div class="sec-h">${h}</div>` : '<div style="height:16px"></div>'}<div class="group">${body}</div>${f ? `<div class="sec-f">${f}</div>` : ''}`;
const kv = (k, v) =>
  `<div class="rw"><span>${k}</span><span class="grow"></span><span class="val">${esc(v)}</span></div>`;
function sheetAccount() {
  const hist = S.history
    .slice(0, 30)
    .map(
      h => `<div class="rw hist"><div class="grow"><b>${esc(h.label)}</b><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(h.type)} · ${esc(h.match)}</span></div>
    <div class="r"><b class="${h.won ? 'good' : 'bad'}">${h.won ? '+' + money(h.returns) : '-' + money(h.stake)}</b><span>${frac(h.odds)}</span></div></div>`,
    )
    .join('');
  const sw = S.sweeps
    .map(s => {
      const me = s.entrants.find(e => e.who === 'You');
      return `<button class="rw" data-act="sweep" data-id="${s.id}"><div class="grow"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:.8235rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.name)}</b><b style="font-size:.7647rem;color:var(--brand-text)">${money(sweepPot(s))}</b></div>
    <small>${esc(s.event)} · hosted by ${esc(s.host)} · ${s.entrants.length} entrants</small>${me ? `<small class="good" style="font-weight:700;display:flex;gap:4px;align-items:center">${I.seal}You're in${me.pick ? ' — ' + esc(me.pick) : ''}</small>` : ''}</div><span class="ter chev2">${I.chevR}</span></button>`;
    })
    .join('');
  const prof = pl(),
    won = S.history.filter(h => h.won).length;
  const seg = ['system', 'light', 'dark']
    .map(v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`)
    .join('');
  return `<div class="group" style="margin-top:16px"><div class="rw" style="padding:14px 16px">${disc('LP', BRAND.accent, 54)}<div><b style="font-size:1rem">Luke P</b><small>@mdrnprblms · Member since Jul 2026</small></div></div></div>
    ${formSec('Balance', `<div class="rw" style="display:block"><div class="big js-bal">${money(S.balance)}</div><div style="font-size:.7059rem;font-weight:700;margin-top:4px" class="${prof >= 0 ? 'good' : 'bad'}">Profit / loss: ${money(prof)}</div></div>`, 'Demo only. £ here is pretend money: nothing can be paid in or taken out.')}
    ${formSec('Stats', `<div class="rw stats"><div><b>${S.history.length}</b><span>Placed</span></div><div><b>${won}</b><span>Won</span></div><div><b>${S.history.length ? Math.round((won / S.history.length) * 100) + '%' : '–'}</b><span>Win rate</span></div></div>`)}
    ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>`)}
    ${formSec('Group bets', sw)}
    ${formSec('Bet history', (S.history.length ? '' : `<div class="rw ter" style="font-size:.7647rem">No bets yet</div>`) + hist + `<button class="rw destr" data-act="reset" style="font-size:1rem">Reset demo</button>`)}`;
}
function sheetSweep(id) {
  const s = S.sweeps.find(x => x.id === id);
  if (!s) return '';
  const me = s.entrants.find(e => e.who === 'You'),
    drawn = s.status === 'drawn';
  const runners = drawn
    ? `<div class="rw" style="font-size:.7647rem;font-weight:700"><span class="${s.winner === 'You' ? 'good' : ''}">${s.winner === 'You' ? 'You won ' + money(sweepPot(s)) + '!' : esc(s.winner) + ' won ' + money(sweepPot(s))}</span></div>`
    : me
      ? `<div class="rw good" style="font-size:.7647rem;font-weight:700">${me.pick ? 'Your pick: ' + esc(me.pick) : "You're in — runners are drawn at random"}</div><button class="rw" data-act="draw" data-id="${id}"><span style="color:var(--brand-text)">Draw it</span></button>`
      : s.runners
          .map(
            r =>
              `<button class="rw" data-act="join" data-id="${id}" data-r="${esc(r)}"><span>${esc(r)}</span><span class="grow"></span><span class="ter">${I.tap}</span></button>`,
          )
          .join('') +
        `<button class="rw" data-act="join" data-id="${id}"><span style="color:var(--brand-text)">Join · £1, draw at random</span></button>`;
  return `${formSec('Details', kv('Event', s.event) + kv('Host', s.host) + kv('Pot', money(sweepPot(s))) + kv('Status', cap(s.status)), "Every £1 goes into the pot and the whole pot goes to the winner. prpht doesn't take a penny – we just run the group chat.")}
    ${s.video ? formSec('Clip', `<video src="${s.video}" controls playsinline style="display:block;width:100%;height:190px;background:#000"></video>`) : ''}
    ${formSec('Runners', runners, s.custom ? 'Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.' : '')}
    ${formSec(`Entrants (${s.entrants.length})`, s.entrants.map(e => `<div class="rw">${avatar(e.who, 28)}<span class="grow">${esc(e.who)}</span>${e.pick ? `<span class="val" style="font-size:.7647rem">${esc(e.pick)}</span>` : ''}</div>`).join(''), s.pending?.length ? `${s.pending.length} invited by text · not in the pot until they join` : '')}
    ${formSec('', `<button class="rw" data-act="sweepchat" data-id="${id}"><span style="color:var(--brand-text)">Group chat</span></button>`)}`;
}
function sheetNewBet() {
  const n = S.newBet,
    ev = D.sweepEvents[n.event];
  const q = n.custom
    ? `<div class="rw"><input type="text" data-in="question" placeholder="Your question" value="${esc(n.question)}" autocomplete="off"></div>
       <div class="rw"><input type="text" data-in="draftResp" placeholder="Answer option" value="${esc(n.draftResp)}" autocomplete="off"><button class="lnk" data-act="addresp">Add</button></div>
       ${n.responses.length ? `<div class="chips">${n.responses.map((r, i) => `<span class="ch"><span>${esc(r)}</span><button data-act="rmresp" data-i="${i}" aria-label="Remove ${esc(r)}">${I.x}</button></span>`).join('')}</div>` : ''}
       <div class="rw" style="font-size:.6471rem;color:var(--label2)">Participants must vote and agree on the outcome. If an agreement is not met, all money will be returned.</div>`
    : `<label class="rw pick"><span>Event</span><span class="grow"></span><span class="val">${esc(ev.event)}</span>${I.updown}<select data-in="event" aria-label="Event">${D.sweepEvents.map((e, i) => `<option value="${i}" ${i === n.event ? 'selected' : ''}>${esc(e.event)}</option>`).join('')}</select></label>
       <div class="rw" style="font-size:.6471rem;color:var(--label2)">Runners: ${esc(ev.runners.join(' · '))}</div>`;
  const clip = n.video
    ? `<div class="rw"><video class="thumb" src="${n.video.url}#t=0.1" muted preload="metadata"></video><div class="grow"><b style="font-size:.8235rem">Video attached</b><small>${esc(n.video.name)}</small></div><button class="ter" data-act="rmvideo" style="font-size:1.1765rem" aria-label="Remove video">${I.xfill}</button></div>`
    : `<label class="rw pick"><span style="color:var(--brand-text);font-size:1.1765rem">${I.video}</span><span>Attach video</span><input type="file" accept="video/*" data-video aria-label="Attach video"></label>`;
  return `${formSec('Name', `<div class="rw"><input type="text" data-in="name" placeholder="e.g. Office sweep" value="${esc(n.name)}" autocomplete="off"></div>`)}
    ${formSec('Question', `<div class="rw"><div class="grow">Custom question<small>Ask your own instead of picking a fixture</small></div><button class="switch" role="switch" aria-checked="${n.custom}" data-act="custom" aria-label="Custom question"></button></div>${q}`)}
    ${formSec('Clip', clip, 'Attach a video — the shout, the celebration, the reason you think this is a lock.')}
    ${formSec(
      'Invite friends',
      D.allFriends
        .map(
          f =>
            `<button class="rw" data-act="invite" data-who="${f}" aria-pressed="${n.invited.has(f)}">${avatar(f, 30)}<span class="grow">${f}</span><span style="font-size:1.2941rem;color:${n.invited.has(f) ? 'var(--accent)' : 'rgba(var(--p),.25)'}">${n.invited.has(f) ? I.chkfill : I.circle}</span></button>`,
        )
        .join('') +
        `<div class="rw"><input type="tel" data-in="draftPhone" placeholder="+44 phone number" value="${esc(n.draftPhone)}" inputmode="tel" autocomplete="off"><button class="lnk" data-act="addphone">Add</button></div>` +
        (n.phoneErr ? `<div class="rw bad" style="font-size:.7059rem" role="alert">${esc(n.phoneErr)}</div>` : '') +
        n.phones
          .map(
            (p, i) =>
              `<div class="rw" style="font-size:.7647rem">${I.phone}<span class="grow">${esc(p.display)}</span><button data-act="rmphone" data-i="${i}" class="ter" style="font-size:1.1765rem" aria-label="Remove ${esc(p.display)}">${I.xfill}</button></div>`,
          )
          .join(''),
      'Invited by text · not in the pot until they join.',
    )}
    ${formSec('', `<button class="rw cta" data-act="create">Create group bet · £1</button>`, '£1 flat entry · the whole pot goes to the winner · 0% fees.')}`;
}
function sheetShare() {
  return `<div class="shline"><small>Sharing</small><b>${esc(S.share.line)}</b></div>
    <div class="shgrid">${S.convos.map(c => `<button data-act="shareto" data-id="${esc(c.id)}">${convoAvatar(c)}<span>${esc(c.who.length > 14 ? c.who.slice(0, 13) + '…' : c.who)}</span></button>`).join('')}</div>`;
}
/* Extra sections for the account page: functions that return HTML, shown in the order they were added. */
const ACCOUNT = [];
const SHEETS = {
  account: { title: 'Account', right: 'Done', label: 'Account', body: sheetAccount },
  newbet: {
    title: 'New group bet',
    left: 'Cancel',
    label: 'New group bet',
    body: sheetNewBet,
    discard: 'Discard this group bet?',
    dirty: () => {
      const n = S.newBet;
      return (
        !!n &&
        !!(
          n.name.trim() ||
          n.question.trim() ||
          n.draftResp.trim() ||
          n.responses.length ||
          n.invited.size ||
          n.phones.length ||
          n.draftPhone.trim() ||
          n.video
        )
      );
    },
  },
  share: { title: 'Send to', right: 'Done', label: 'Share bet', cls: 'half', body: sheetShare },
  odds: { title: 'Odds history', right: 'Done', label: 'Odds history', cls: 'half', body: sheetOdds },
  slip: { label: 'Bet slip', cls: 'slip' },
};
function sheetShell() {
  const sh = S.sheet,
    cfg = SHEETS[sh.type];
  if (sh.type === 'slip') return sheetSlip();
  const sub = sh.nav[0];
  const pushed = sub
    ? `<div class="push sheet-pushed" data-key="push"><div class="nav"><button class="nb l" data-act="subback">${I.chevL}${cfg.title}</button><h2>${esc(S.sweeps.find(s => s.id === sub)?.name || '')}</h2><span></span></div><div class="sheet-body">${sheetSweep(sub)}</div></div>`
    : '';
  return `<div class="nav" data-grab data-key="nav"><span class="l">${cfg.left ? `<button class="nb" data-act="close">${cfg.left}</button>` : ''}</span><h2>${cfg.title}</h2><span class="r">${cfg.right ? `<button class="nb b" data-act="close">${cfg.right}</button>` : ''}</span></div>
    <div class="sheet-body" data-key="main">${cfg.body()}</div>${faultHTML()}${pushed}`;
}
function renderSheet() {
  const host = $('#sheets');
  if (host.dataset.closing) return;
  if (!S.sheet) {
    host.textContent = '';
    return;
  }
  const cfg = SHEETS[S.sheet.type];
  let sheet = $('.sheet', host);
  if (!sheet) {
    host.innerHTML = `<div class="scrim" data-act="close"></div><div class="sheet ${cfg.cls || ''}" role="dialog" aria-modal="true" aria-label="${cfg.label}"></div>`;
    sheet = $('.sheet', host);
    morph(sheet, sheetShell());
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        sheet.classList.add('in');
        $('.scrim', host)?.classList.add('in');
      }),
    );
    setTimeout(() => $('.nb, .slipcap', sheet)?.focus({ preventScroll: true }), 60);
    return;
  }
  morph(sheet, sheetShell());
}
function openSheet(type) {
  if (type === 'newbet') S.newBet = newDraft();
  S.sheet = { type, nav: [] };
  S.fault = '';
  const host = $('#sheets');
  host.dataset.closing = '';
  host.textContent = '';
  renderSheet();
}
/* Closing by hand. Asks first when something has been written and not sent. */
async function dismissSheet() {
  const cfg = S.sheet && SHEETS[S.sheet.type];
  if (
    cfg?.dirty?.() &&
    !(await ask({ title: cfg.discard, action: 'Discard', cancel: 'Keep editing', destructive: true }))
  )
    return;
  closeSheet();
}
document.addEventListener(
  'click',
  e => {
    if (S.fault && e.target.closest('#sheets button')) S.fault = '';
  },
  true,
);
document.addEventListener('input', e => {
  if (S.fault && e.target.closest('#sheets')) {
    S.fault = '';
    $$('#sheets .fault').forEach(p => p.remove());
  }
});
function closeSheet() {
  const host = $('#sheets'),
    sheet = $('.sheet', host);
  if (!sheet) return;
  host.dataset.closing = '1';
  sheet.style.removeProperty('--drag');
  sheet.classList.remove('in', 'dragging');
  $('.scrim', host).classList.remove('in');
  setTimeout(() => {
    if (!host.dataset.closing) return;
    S.sheet = null;
    host.dataset.closing = '';
    host.textContent = '';
  }, 400);
}
function shareBet(data) {
  S.share = data;
  openSheet('share');
}

/* Drag-to-dismiss on the sheet header (swipe down) */
(() => {
  let y0 = null,
    sheet = null,
    dragged = false,
    speed = 0,
    last = 0,
    lastY = 0;
  document.addEventListener('pointerdown', e => {
    dragged = false;
    const g = e.target.closest('[data-grab]');
    if (!g || e.target.closest('button:not([data-grab])')) return;
    sheet = g.closest('.sheet');
    if (!sheet || $('#sheets').dataset.closing) return;
    const at = new DOMMatrix(getComputedStyle(sheet).transform).m42; // still opening or settling: hold it there
    if (at > 6) {
      sheet.classList.add('dragging');
      sheet.style.setProperty('--drag', at + 'px');
    }
    y0 = e.clientY - at * scaleNow;
    speed = 0;
    last = performance.now();
    lastY = e.clientY;
  });
  document.addEventListener('pointermove', e => {
    if (y0 == null) return;
    const now = performance.now();
    if (now > last) {
      speed = ((e.clientY - lastY) / scaleNow / (now - last)) * 0.6 + speed * 0.4;
      last = now;
      lastY = e.clientY;
    }
    const d = Math.max(0, (e.clientY - y0) / scaleNow);
    if (d > 6) {
      dragged = true;
      sheet.classList.add('dragging');
      sheet.style.setProperty('--drag', d + 'px');
    }
  });
  const end = go => e => {
    if (y0 == null) return;
    const d = (e.clientY - y0) / scaleNow,
      flick = performance.now() - last < 80 ? speed : 0;
    y0 = null;
    const away = go && dragged && (flick > 0.5 ? d > 16 : d > 110 && flick > -0.3);
    sheet.classList.remove('dragging');
    sheet.style.setProperty('--drag', away && !SHEETS[S.sheet?.type]?.dirty?.() ? d + 'px' : '0px');
    if (away) dismissSheet();
  };
  document.addEventListener('pointerup', end(true));
  document.addEventListener('pointercancel', end(false));
  document.addEventListener(
    'click',
    e => {
      if (dragged && e.target.closest('[data-grab]')) {
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
})();

/* Scrub the price history: horizontal only, so a vertical drag still pages the feed. */
document.addEventListener('pointerdown', e => {
  const cv = e.target.closest('canvas.chart');
  if (!cv) return;
  const x0 = e.clientX,
    y0 = e.clientY,
    id = cv.dataset.fx;
  const set = x => {
    const r = cv.getBoundingClientRect();
    S.chart[id] = Math.round(Math.max(0, Math.min(1, (x - r.left) / r.width)) * 89);
    renderAll();
    drawCharts();
  };
  const move = ev => {
    if (Math.abs(ev.clientX - x0) >= Math.abs(ev.clientY - y0)) set(ev.clientX);
  };
  const stop = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', stop);
    document.removeEventListener('pointercancel', stop);
  };
  set(e.clientX);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
});
