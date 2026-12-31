/* What a tap, a form or a key does, and startApp(), which each version calls once. */
import { STAKE } from './rules.js';
import { ACTIONS, HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, $$ } from './helpers.js';
import { fault, offSlip, useLayers, useMessageOptions, useQuestions, useSlides } from './dialogs.js';
import { addToCalendar, clearSlip, normalisePhone, removeBet, setTheme } from './actions.js';
import { feedPager, useFeed } from './page-foryou.js';
import { renderSlipBar } from './page-slip.js';
import { anchorAgain, anchorMap } from './page-fixtures.js';
import { closeThread, renderAll } from './pages.js';
import { closeSheet, dismissSheet, openSheet, renderSheet, useSheetDrag, useSheetFaults } from './sheets.js';
import { Crash, H2H, gameAction } from './games.js';
import { Background } from './background.js';
import { useCreate } from './create.js';

/* ===== Events ===== */
Object.assign(ACTIONS, {
  g(d) {
    gameAction(d.g, d.a, d.v);
  },
  friendgame(d) {
    H2H.pick(d.v);
  },
  challenge(d) {
    H2H.challenge(d.who, d.v);
  },
  tab(d) {
    // For You pressed while already on it: back to the top of the feed
    if (+d.i === 0 && S.page === 0) return feedPager.go(0);
    HOOKS.goPage(+d.i);
  },
  bet(d) {
    HOOKS.placeBet(d.fx, { name: d.sn, odds: +d.o });
  },
  like(d) {
    S.liked.has(d.fx) ? S.liked.delete(d.fx) : S.liked.add(d.fx);
    renderAll();
  },
  more(d) {
    S.open.has(d.id) ? S.open.delete(d.id) : S.open.add(d.id);
    renderAll();
  },
  slip() {
    openSheet('slip');
  },
  clear() {
    offSlip('Slip cleared', clearSlip);
  },
  rm(d) {
    offSlip('Removed from your bet slip', () => removeBet(d.id));
  },
  place() {
    HOOKS.runSimulation();
  },
  account() {
    openSheet('account');
  },
  newbet() {
    openSheet('newbet');
  },
  close() {
    dismissSheet();
  },
  subback() {
    const p = $('.sheet-pushed');
    if (p) {
      p.classList.add('out');
      setTimeout(() => {
        if (S.sheet) S.sheet.nav = [];
        renderSheet();
      }, 280);
    }
  },
  theme(d) {
    setTheme(d.v);
    renderAll();
  },
  fx(d) {
    S.expanded = d.id && S.expanded !== d.id ? d.id : null;
    renderAll();
  },
  calendar(d) {
    addToCalendar(d.id);
  },
  back() {
    closeThread();
  },
  custom() {
    S.newBet.custom = !S.newBet.custom;
    renderSheet();
  },
  invite(d) {
    S.newBet.invited.has(d.who) ? S.newBet.invited.delete(d.who) : S.newBet.invited.add(d.who);
    renderSheet();
  },
  rmvideo() {
    URL.revokeObjectURL(S.newBet.video.url);
    S.newBet.video = null;
    renderSheet();
  },
  addresp() {
    const n = S.newBet,
      v = n.draftResp.replace(/\s+/g, ' ').trim();
    if (!v) return;
    if (n.responses.some(r => r.toLowerCase() === v.toLowerCase())) {
      fault('Already added');
      return;
    }
    if (n.responses.length >= 8) {
      fault('Eight answers max');
      return;
    }
    n.responses.push(v);
    n.draftResp = '';
    const i = $('[data-in=draftResp]');
    if (i) i.value = '';
    renderSheet();
  },
  rmresp(d) {
    S.newBet.responses.splice(+d.i, 1);
    renderSheet();
  },
  addphone() {
    const n = S.newBet,
      v = n.draftPhone.trim();
    if (!v) n.phoneErr = 'Enter a number first';
    else {
      const key = normalisePhone(v);
      if (!key) n.phoneErr = "That doesn't look like a phone number";
      else if (n.phones.some(p => p.key === key)) n.phoneErr = 'Already invited';
      else {
        n.phones.push({ display: v, key });
        n.draftPhone = '';
        n.phoneErr = '';
        const i = $('[data-in=draftPhone]');
        if (i) i.value = '';
      }
    }
    renderSheet();
  },
  rmphone(d) {
    S.newBet.phones.splice(+d.i, 1);
    renderSheet();
  },
  create() {
    if (HOOKS.createGroupBet()) {
      closeSheet();
      renderAll();
    } else renderSheet();
  },
});
/* Called once by each version, when its own parts are in place. */
export function startApp() {
  S.started = true;
  useQuestions();
  useSlides();
  useMessageOptions();
  useSheetFaults();
  useSheetDrag();
  listen();
  boot();
}
function listen() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (t && !t.disabled) ACTIONS[t.dataset.act]?.(t.dataset, t, e);
  });
  document.addEventListener('submit', e => {
    if (e.target.id === 'composer') {
      e.preventDefault();
      HOOKS.sendMessage();
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.sel === 'sport') {
      S.sport = t.value;
      Crash.suspend();
      renderAll();
    }
    if (t.dataset.sel === 'filter') {
      S.filter = t.value;
      renderAll();
      $('.board-list').scrollTop = 0;
    }
    if (t.matches('[data-video]') && t.files[0] && S.newBet) {
      S.newBet.video = { url: URL.createObjectURL(t.files[0]), name: t.files[0].name };
      renderSheet();
    }
  });
  document.addEventListener('input', e => {
    const r = e.target;
    if (r.matches('input[type=range]')) {
      if (S.simulating) return;
      const stake = Math.min(STAKE, Math.max(0, Math.round(+r.value * 20) / 20));
      if (r.dataset.id === 'acca') S.accaStake = stake;
      else {
        const b = S.bets.find(x => x.id === r.dataset.id);
        if (!b) return;
        b.stake = stake;
      }
      renderSheet();
      renderSlipBar();
      return;
    }
    const k = r.dataset.in;
    if (!k || !S.newBet) return;
    if (k === 'event') {
      S.newBet.event = +r.value;
      renderSheet();
    } else S.newBet[k] = r.value;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (H2H.picker) H2H.cancel();
      else if (S.sheet) dismissSheet();
      else if (H2H.open) H2H.close();
      else if (S.expanded) {
        S.expanded = null;
        renderAll();
      } else if (S.day) {
        S.day = null;
        renderAll();
      } else if (S.thread) closeThread();
    }
    if (e.key === 'Enter' && e.target.matches?.('[data-in=draftResp]')) {
      e.preventDefault();
      $('[data-act=addresp]')?.click();
    }
    if (e.key === 'Enter' && e.target.matches?.('[data-in=draftPhone]')) {
      e.preventDefault();
      $('[data-act=addphone]')?.click();
    }
  });
}

/* ===== Fit device to the window (desktop frame) ===== */
export let scaleNow = 1;
function fit() {
  const dev = $('#device'),
    box = $('#fit');
  if (document.body.classList.contains('app') || matchMedia('(max-width:520px),(max-height:620px)').matches) {
    scaleNow = 1;
    box.style.width = box.style.height = '';
    dev.style.transform = '';
    return;
  }
  const s = Math.min(1, (innerHeight - 56) / 852, (innerWidth - 56) / 393);
  scaleNow = s;
  box.style.width = 393 * s + 'px';
  box.style.height = 852 * s + 'px';
  dev.style.transform = `scale(${s})`;
}

/* ===== Boot ===== */
function boot() {
  useCreate();
  addEventListener('resize', () => {
    fit();
    feedPager.layout(0);
    feedPager.fit();
    HOOKS.drawCharts();
  });
  let saved = 'system';
  try {
    saved = localStorage.getItem('prpht-theme') || 'system';
  } catch {}
  const q = new URLSearchParams(location.search).get('theme');
  if (q === 'dark' || q === 'light') {
    S.theme = q;
    document.documentElement.dataset.theme = q;
  } else setTheme(saved);
  useFeed();
  fit();
  $$('.page').forEach((p, n) => (p.inert = n !== 0));
  renderAll();
  anchorMap();
  useLayers();
  Background.start();
  document.fonts?.ready.then(() => {
    renderAll();
    anchorAgain();
  });
}
