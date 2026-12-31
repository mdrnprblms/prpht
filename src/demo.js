/* Starts the demo: fills in what the shared files left blank, then runs the app. */
import { kickoffParser } from './rules.js';
import { ACTIONS, HOOKS } from './hooks.js';
import { S } from './state.js';
import { I, KICK, PHOTOS, reduceMotion } from './helpers.js';
import { toast } from './dialogs.js';
import { renderAll } from './pages.js';
import { SHEETS, closeSheet, openSheet, renderSheet } from './sheets.js';
import { H2H } from './games.js';
import { startApp } from './main.js';
import { useInvites } from './invites.js';
import {
  D,
  DEMO_PHOTOS,
  FRIEND_BETS,
  drawSweep,
  joinSweep,
  organiseParty,
  partyChat,
  seedSweeps,
  sheetNewBet,
  sweepChat,
  toggleGoing,
} from './demo-groups.js';
import { resetDemo, sheetAccount } from './demo-slip.js';
import { convo, friendPager, useFriendPager, nowLabel, sheetShare } from './demo-friends.js';
import { rebuildFeed, sheetOdds } from './demo-feed.js';
import { useSkins } from './skins.js';

S.me = 'Luke P';
S.balance = 10;
S.sports = D.sportsList;
S.markets = D.marketSports;
S.convos = JSON.parse(JSON.stringify(D.conversations));
S.sweeps = seedSweeps();
Object.assign(PHOTOS, DEMO_PHOTOS);
Object.assign(KICK, kickoffParser(D.fixtures.map(f => f.time)));
HOOKS.mapHint = () =>
  `<button class="hint" data-act="custombet">${I.pluscirc}Add a custom bet to create a private event</button>`;
useSkins();
SHEETS.account.body = sheetAccount;
SHEETS.newbet.body = sheetNewBet;
SHEETS.share = { title: 'Send to', right: 'Done', label: 'Share bet', cls: 'half', body: sheetShare };
SHEETS.odds = { title: 'Odds history', right: 'Done', label: 'Odds history', cls: 'half', body: sheetOdds };

/* What a tap does, for the buttons only the demo has. */
Object.assign(ACTIONS, {
  playmatch(d) {
    H2H.play(d.id);
  },
  odds(d) {
    S.oddsFx = d.fx;
    openSheet('odds');
    HOOKS.drawCharts();
  },
  share(d) {
    const fx = HOOKS.fixture(d.fx),
      s = fx.sels[Math.min(fx.target, fx.sels.length - 1)];
    HOOKS.shareBet({ matchId: fx.id, selection: s.name, match: fx.match, odds: s.odds, line: s.line });
  },
  sharef(d) {
    const b = FRIEND_BETS[+d.i];
    HOOKS.shareBet({ matchId: b.matchId, selection: b.selection, match: b.match, odds: b.odds, line: b.line });
  },
  shareto(d) {
    const c = convo(d.id),
      sh = S.share;
    if (!c || !sh) return;
    c.msgs.push({
      fromMe: true,
      kindBet: true,
      matchId: sh.matchId,
      selection: sh.selection,
      match: sh.match,
      odds: sh.odds,
      line: sh.line,
      text: '',
      t: nowLabel(),
    });
    toast('Sent to ' + c.who);
    closeSheet();
    renderAll();
  },
  custombet() {
    openSheet('newbet');
    S.newBet.custom = true;
    renderSheet();
  },
  sweep(d) {
    S.sheet.nav = [d.id];
    renderSheet();
  },
  join(d) {
    joinSweep(d.id, d.r);
    renderAll();
  },
  draw(d) {
    drawSweep(d.id);
    renderAll();
  },
  sweepchat(d) {
    const cid = sweepChat(d.id);
    renderAll();
    if (cid) HOOKS.openThread(cid);
  },
  reset() {
    resetDemo();
  },
  organise(d) {
    organiseParty(d.id);
    renderAll();
  },
  going(d) {
    toggleGoing(d.id);
    renderAll();
  },
  partychat(d) {
    const cid = partyChat(d.id);
    renderAll();
    if (cid) HOOKS.openThread(cid);
  },
  copy(d, t) {
    const b = FRIEND_BETS[+d.i],
      sel = HOOKS.fixture(b.matchId)?.sels.find(s => s.name === b.selection) || { name: b.selection, odds: b.odds };
    HOOKS.placeBet(b.matchId, sel);
    if (t.classList.contains('mini')) toast(`Copied ${b.who}'s bet`);
  },
  thread(d) {
    HOOKS.openThread(d.id);
  },
});

/* The Friends page's carousel moves itself along while it is on screen. */
useFriendPager();
const demoGoPage = HOOKS.goPage;
HOOKS.goPage = i => {
  if (i === 3) friendPager.touched = Date.now();
  demoGoPage(i);
};
addEventListener('resize', () => {
  friendPager.layout(0);
  friendPager.fit();
});
setInterval(() => {
  if (
    reduceMotion ||
    S.page !== 3 ||
    S.thread ||
    S.sheet ||
    H2H.open ||
    H2H.picker ||
    Date.now() - friendPager.touched < 5000
  )
    return;
  friendPager.touched = Date.now();
  friendPager.go((friendPager.index + 1) % friendPager.count);
}, 1000);
rebuildFeed();
startApp();
useInvites();
