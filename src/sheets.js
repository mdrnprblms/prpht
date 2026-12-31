/* Everything that slides up from the bottom. */
import { HOOKS } from './hooks.js';
import { S, newDraft } from './state.js';
import { $, $$, I, esc } from './helpers.js';
import { ask, faultHTML } from './dialogs.js';
import { morph } from './pager.js';
import { sheetSlip } from './page-slip.js';
import { scaleNow } from './main.js';

/* ===== Sheets ===== */
export const formSec = (h, body, f) =>
  `${h ? `<div class="sec-h">${h}</div>` : '<div class="h16"></div>'}<div class="group">${body}</div>${f ? `<div class="sec-f">${f}</div>` : ''}`;
export const kv = (k, v) =>
  `<div class="rw"><span>${k}</span><span class="grow"></span><span class="val">${esc(v)}</span></div>`;
/* Extra sections for the account page: functions that return HTML, shown in the order they were added. */
export const ACCOUNT = [];
/* The demo and the beta each give account and newbet their body, and add sheets of their own. */
export const SHEETS = {
  account: { title: 'Account', right: 'Done', label: 'Account' },
  newbet: {
    get title() {
      return S.newBet?.custom ? 'New custom bet' : 'New group bet';
    },
    left: 'Cancel',
    label: 'New bet',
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
  slip: { label: 'Bet slip', cls: 'slip' },
};
function sheetShell() {
  const sh = S.sheet,
    cfg = SHEETS[sh.type];
  if (sh.type === 'slip') return sheetSlip();
  const sub = sh.nav[0];
  const pushed = sub
    ? `<div class="push sheet-pushed" data-key="push"><div class="nav"><button class="nb l" data-act="subback">${I.chevL}${cfg.title}</button><h2>${esc(S.sweeps.find(s => s.id === sub)?.name || '')}</h2><span></span></div><div class="sheet-body">${HOOKS.sheetSweep(sub)}</div></div>`
    : '';
  return `<div class="nav" data-grab data-key="nav"><span class="l">${cfg.left ? `<button class="nb" data-act="close">${cfg.left}</button>` : ''}</span><h2>${cfg.title}</h2><span class="r">${cfg.right ? `<button class="nb b" data-act="close">${cfg.right}</button>` : ''}</span></div>
    <div class="sheet-body" data-key="main">${cfg.body()}</div>${faultHTML()}${pushed}`;
}
export function renderSheet() {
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
export function openSheet(type) {
  if (type === 'newbet') S.newBet = newDraft();
  S.sheet = { type, nav: [] };
  S.fault = '';
  const host = $('#sheets');
  host.dataset.closing = '';
  host.textContent = '';
  renderSheet();
}
/* Closing by hand. Asks first when something has been written and not sent. */
export async function dismissSheet() {
  const cfg = S.sheet && SHEETS[S.sheet.type];
  if (
    cfg?.dirty?.() &&
    !(await ask({ title: cfg.discard, action: 'Discard', cancel: 'Keep editing', destructive: true }))
  )
    return;
  closeSheet();
}
export function useSheetFaults() {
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
}
export function closeSheet() {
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

/* Drag-to-dismiss on the sheet header (swipe down) */
export function useSheetDrag() {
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
}
