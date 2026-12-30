/* The bottom menu, moving between pages, and drawing whichever is on show. */
import { money } from './rules.js';
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, $$, I } from './helpers.js';
import { morph } from './pager.js';
import { feedPager } from './page-foryou.js';
import { pageSlip, renderSlipBar } from './page-slip.js';
import { anchorMap } from './page-fixtures.js';
import { renderSheet } from './sheets.js';
import { Crash, drawCurves, renderGames } from './games.js';

const TABS = ['For You', 'Bet slip', 'Fixtures', 'Friends'];
HOOKS.renderBar = function renderBar() {
  const t = i =>
    `<button class="tab" data-act="tab" data-i="${i}" ${S.page === i ? 'aria-current="page"' : ''}><span>${TABS[i]}</span></button>`;
  morph(
    $('#bar'),
    `<div class="row">${t(0)}${t(1)}<button class="plus squish" data-act="newbet" aria-label="Create group bet"><b>${I.plus}</b></button>${t(2)}${t(3)}</div>`,
  );
};
HOOKS.goPage = function goPage(i) {
  S.page = i;
  $$('.page').forEach((p, n) => {
    p.classList.toggle('on', n === i);
    p.inert = n !== i;
  });
  if (i !== 0) Crash.suspend();
  renderAll();
  anchorMap();
};

/* ===== Render ===== */
export const renderBalances = () => $$('.js-bal').forEach(e => (e.textContent = money(S.balance)));
/* Only the page on show is drawn; goPage() draws the next one as it arrives. */
const PAGES = [
  () => HOOKS.renderForYou(),
  () => morph($('#p1'), pageSlip()),
  () => morph($('#p2'), HOOKS.pageFixtures()),
  () => HOOKS.renderFriends(),
];
export function renderAll() {
  PAGES[S.page]();
  renderSlipBar();
  HOOKS.renderBar();
  HOOKS.renderThread();
  renderOverlays();
  renderSheet();
  renderGames();
  feedPager.fit();
  renderBalances();
  HOOKS.drawCharts();
}
/* A game moved money or changed state: cheaper than redrawing every page. */
export function gamesChanged() {
  renderGames();
  renderBalances();
  feedPager.fit();
  drawCurves();
  if (S.sheet) renderSheet();
}
export function renderOverlays() {
  morph($('#overlays'), HOOKS.matchHTML() + HOOKS.pickerHTML());
  renderGames();
}

/* ===== Thread (pushed) with composer ===== */
export function closeThread() {
  const v = $('.thread-v');
  if (!v) return;
  v.classList.add('out');
  setTimeout(() => {
    S.thread = null;
    HOOKS.renderThread();
  }, 280);
}
