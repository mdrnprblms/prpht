/* The Friends page, the bottom menu, drawing whichever page is on show, and the chat over it. */
/* ===== Friends ===== */
function friendCard(b, i) {
  const on = isPlaced(b.matchId, b.selection);
  return `<article class="fcard"><div class="who">${avatar(b.who, 36)}<div><b>${esc(b.who)}</b><span>${esc(b.ago)}</span></div></div><div class="grow"></div>
    <h3>${esc(b.line)}</h3><q>“${esc(b.note)}”</q><div class="grow"></div>
    <div class="foot"><div class="acts"><button class="copy squish" data-act="copy" data-i="${i}">${on ? I.check : I.copy}${on ? 'Placed' : 'Copy £1'}</button>
    <button class="rnd" data-act="sharef" data-i="${i}" aria-label="Share this bet">${I.share}</button></div>
    <div class="r"><b>${frac(b.odds)}</b><span>${esc(b.match)}</span></div></div></article>`;
}
function renderFriends() {
  friendPager.set('friends', FRIEND_BETS.map(friendCard));
  morph(
    $('#fr-msgs'),
    `<div class="msg-h"><small>MESSAGES</small><span><button class="gb" data-act="friendgame" data-v="">+ Game</button><button class="gb" data-act="newbet">+ Group bet</button></span></div>
    <div class="vscroll" style="flex:1"><div style="padding-bottom:var(--bar-h)">${S.convos
      .map(c => {
        const last = c.msgs[c.msgs.length - 1];
        return `<button class="convo" data-key="${esc(c.id)}" data-act="thread" data-id="${esc(c.id)}">${convoAvatar(c)}<div class="m"><b>${esc(c.who)}${c.group ? `<em> · ${(c.members || []).length}</em>` : ''}</b><span>${lastLine(c)}</span></div>
        <small class="ter">${esc(last ? last.t : '')}</small>${I.chevR}</button>`;
      })
      .join('')}</div></div>`,
  );
}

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
  if (i === 3) friendPager.touched = Date.now();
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
function renderThread() {
  const host = $('#thread-host'),
    c = S.thread && convo(S.thread);
  if (!c) {
    host.textContent = '';
    return;
  }
  const msgs = c.msgs
    .map(m => {
      if (m.system) return `<div class="sysmsg"><span>${esc(m.text)}</span></div>`;
      const me = m.fromMe;
      if (m.kindBet)
        return `<div class="bub ${me ? 'me' : ''}"><div class="bb"><div class="h">${I.trophy}${esc(m.match)}</div><p>${esc(m.line)}</p><div class="f">
        <button class="pill squish" data-act="bet" data-fx="${m.matchId}" data-sn="${esc(m.selection)}" data-o="${m.odds}">${isPlaced(m.matchId, m.selection) ? 'On slip ✓' : '£1 bet ' + esc(m.selection)}</button><b>${frac(m.odds)}</b></div></div></div>`;
      const sender = !me && c.group && m.who ? `<small class="who">${esc(m.who)}</small>` : '';
      return `<div class="bub ${me ? 'me' : ''}"><div class="tcol">${sender}<div class="tb" style="${me ? `background:${c.color}d9` : ''}">${esc(m.text)}</div><small class="ts">${esc(m.t || '')}</small></div></div>`;
    })
    .join('');
  const games = c.group
    ? ''
    : `<div class="tgames" data-key="games"><div class="chips-row"><small>PLAY</small>${['blackjack', 'farkle'].map(k => `<button class="friend" data-act="challenge" data-who="${esc(c.who)}" data-v="${k}" aria-label="Challenge ${esc(c.who)} to ${GAMES[k].title}">${GI[k]}${GAMES[k].title}</button>`).join('')}</div>
    ${H2H.openWith(c.who)
      .map(
        m =>
          `<button class="openm" data-act="playmatch" data-id="${m.id}"><i>${GI[m.game]}</i><span><b>${GAMES[m.game].title} · waiting on you</b><small>${money(m.stake)} each · pot ${money(m.stake * 2)}</small></span><em>Play</em></button>`,
      )
      .join('')}</div>`;
  const fresh = !$('.thread-v', host),
    count = c.msgs.length,
    body0 = $('[data-th]', host);
  const grew = body0 && +body0.dataset.n !== count;
  morph(
    host,
    `<div class="push thread-v"><div class="nav"><button class="nb l" data-act="back" aria-label="Back">${I.chevL}</button><h2>${convoAvatar(c, 28)}${esc(c.who)}</h2><span></span></div>
    ${games}<div class="sheet-body" data-key="msgs" data-th data-n="${count}" style="flex:1;padding:0"><div class="thread">${msgs}</div></div>
    <form class="composer" id="composer" data-key="composer"><input id="msg-in" type="text" placeholder="Message" autocomplete="off" aria-label="Message"><button type="submit" class="send" aria-label="Send">${I.up}</button></form></div>`,
  );
  const body = $('[data-th]', host);
  if (fresh || grew) body.scrollTop = body.scrollHeight;
}
function sendMessage() {
  const i = $('#msg-in'),
    text = i?.value.trim(),
    c = convo(S.thread);
  if (!text || !c) return;
  c.msgs.push({ fromMe: true, text, t: nowLabel() });
  i.value = '';
  renderAll();
  i.focus();
}
function closeThread() {
  const v = $('.thread-v');
  if (!v) return;
  v.classList.add('out');
  setTimeout(() => {
    S.thread = null;
    renderThread();
  }, 280);
}
function openThread(id) {
  if (S.sheet) closeSheet();
  S.thread = id;
  renderThread();
}
