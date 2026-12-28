/* The bottom menu, moving between pages, and drawing whichever is on show. */

const TABS = ['For You', 'Bet slip', 'Fixtures', 'Friends'];
function renderBar() {
  const t = i =>
    `<button class="tab" data-act="tab" data-i="${i}" ${S.page === i ? 'aria-current="page"' : ''}><span>${TABS[i]}</span></button>`;
  morph(
    $('#bar'),
    `<div class="row">${t(0)}${t(1)}<button class="plus squish" data-act="newbet" aria-label="Create group bet"><b>${I.plus}</b></button>${t(2)}${t(3)}</div>`,
  );
}
function goPage(i) {
  S.page = i;
  $$('.page').forEach((p, n) => {
    p.classList.toggle('on', n === i);
    p.inert = n !== i;
  });
  if (i !== 0) Crash.suspend();
  renderAll();
  anchorMap();
}

/* ===== Render ===== */
const renderBalances = () => $$('.js-bal').forEach(e => (e.textContent = money(S.balance)));
/* Only the page on show is drawn; goPage() draws the next one as it arrives. */
const PAGES = [
  () => renderForYou(),
  () => morph($('#p1'), pageSlip()),
  () => morph($('#p2'), pageFixtures()),
  () => renderFriends(),
];
function renderAll() {
  PAGES[S.page]();
  renderSlipBar();
  renderBar();
  renderThread();
  renderOverlays();
  renderSheet();
  renderGames();
  feedPager.fit();
  renderBalances();
  drawCharts();
}
/* A game moved money or changed state: cheaper than redrawing every page. */
function gamesChanged() {
  renderGames();
  renderBalances();
  feedPager.fit();
  drawCurves();
  if (S.sheet) renderSheet();
}
function renderOverlays() {
  morph($('#overlays'), matchHTML() + pickerHTML());
  renderGames();
}

/* ===== Thread (pushed) with composer ===== */
function closeThread() {
  const v = $('.thread-v');
  if (!v) return;
  v.classList.add('out');
  setTimeout(() => {
    S.thread = null;
    renderThread();
  }, 280);
}
