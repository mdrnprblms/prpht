/* Beta only: the phone's back button or gesture closes whatever is on top, then returns to For You,
   and only then leaves the app. Every open layer has one entry in the browser's history. */
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, $$, MINI } from './helpers.js';
import { asking } from './dialogs.js';
import { closeThread, renderAll } from './pages.js';
import { dismissSheet } from './sheets.js';
import { H2H } from './games.js';

export function useBack() {
  const device = $('.device'),
    HEADS = '[data-gw="back"]';
  const now = (el, close) => {
    // the system has already animated it away
    if (el) el.style.transition = 'none';
    close();
  };
  /* What is open, bottom to top, and how to close each. Anything already on its way out is not counted. */
  function layers() {
    const list = [],
      add = (on, close) => {
        if (on) list.push(close);
      };
    add(S.page, () => HOOKS.goPage(0));
    const mini = $('.mm-back', device);
    add(S.page === 0 && S.sport === MINI && mini && !mini.hidden, () => mini.click());
    add(S.day, () => {
      S.day = null;
      renderAll();
    });
    add(S.expanded, () => {
      S.expanded = null;
      renderAll();
    });
    add(S.thread && !$('.thread-v.out', device), quick =>
      quick ? ((S.thread = null), HOOKS.renderThread()) : closeThread(),
    );
    const prof = $('.prof:not([hidden])', device),
      leaveProfile = () => $('[data-act="profile.close"]', prof).click();
    add(prof && !prof.matches('.over'), leaveProfile);
    add(H2H.open, () => H2H.close());
    add(H2H.picker, () => H2H.cancel());
    for (const box of $$('.ov', device)) if (box.parentElement === device) add(true, () => $(HEADS, box)?.click());
    const sheets = $('#sheets');
    add(S.sheet && !sheets.dataset.closing, quick => now(quick && $('.sheet', sheets), dismissSheet));
    add(S.sheet?.nav?.length && !$('.sheet-pushed.out', sheets), () => $('[data-act="subback"]', sheets)?.click());
    add(prof?.matches('.over'), leaveProfile);
    add($('.pview:not([hidden])', device), () => $('[data-act="profile.shut"]', device).click());
    add($('.qb:not([hidden]) .qbcard', device), () => $('.qb button[data-act="foryou.cancel"]', device).click());
    add($('.story:not([hidden])', device), () => $('[data-act="group.closestory"]', device)?.click());
    add($('.ed:not([hidden])', device), () => $('.ed [data-act="editor.close"]', device).click());
    add($('.photoview', device), () => $('.photoview button', device).click());
    add(asking, () => asking.done(false));
    return list;
  }

  let have = history.state?.layer || 0,
    skip = false; // entries we hold, and a move we made ourselves
  history.scrollRestoration = 'manual';
  function sync() {
    if (skip) return;
    const want = layers().length;
    while (have < want) history.pushState({ layer: ++have }, '');
    if (have > want) {
      skip = true;
      history.go(want - have);
    }
  }
  addEventListener('popstate', e => {
    const at = e.state?.layer || 0,
      mine = skip;
    skip = false;
    if (!mine) for (let n = have - at, open = layers(); n > 0 && open.length; n--) open.pop()(e.hasUAVisualTransition);
    have = at;
    later();
  });
  let due = 0;
  const later = () => {
    if (!due)
      due = setTimeout(() => {
        due = 0;
        sync();
      }, 30);
  };
  new MutationObserver(later).observe(device, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['hidden', 'class', 'data-closing'],
  });
  later();
}
