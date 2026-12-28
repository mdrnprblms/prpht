/* What a tap, a form or a key does, then start. Loaded last of the shared files. */
/* ===== Events ===== */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act,
    d = t.dataset;
  switch (a) {
    case 'g':
      gameAction(d.g, d.a, d.v);
      break;
    case 'friendgame':
      H2H.pick(d.v);
      break;
    case 'challenge':
      H2H.challenge(d.who, d.v);
      break;
    case 'playmatch':
      H2H.play(d.id);
      break;
    case 'tab':
      goPage(+d.i);
      break;
    case 'bet':
      placeBet(d.fx, { name: d.sn, odds: +d.o });
      break;
    case 'odds':
      S.oddsFx = d.fx;
      openSheet('odds');
      drawCharts();
      break;
    case 'like':
      S.liked.has(d.fx) ? S.liked.delete(d.fx) : S.liked.add(d.fx);
      renderAll();
      break;
    case 'share':
      {
        const fx = fixture(d.fx),
          s = fx.sels[Math.min(fx.target, fx.sels.length - 1)];
        shareBet({ matchId: fx.id, selection: s.name, match: fx.match, odds: s.odds, line: s.line });
      }
      break;
    case 'sharef':
      {
        const b = FRIEND_BETS[+d.i];
        shareBet({ matchId: b.matchId, selection: b.selection, match: b.match, odds: b.odds, line: b.line });
      }
      break;
    case 'shareto':
      {
        const c = convo(d.id),
          sh = S.share;
        if (!c || !sh) break;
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
      }
      break;
    case 'more':
      S.open.has(d.id) ? S.open.delete(d.id) : S.open.add(d.id);
      renderAll();
      break;
    case 'slip':
      openSheet('slip');
      break;
    case 'clear':
      offSlip('Slip cleared', clearSlip);
      break;
    case 'rm':
      offSlip('Removed from your bet slip', () => removeBet(d.id));
      break;
    case 'place':
      runSimulation();
      break;
    case 'account':
      openSheet('account');
      break;
    case 'newbet':
      openSheet('newbet');
      break;
    case 'custombet':
      openSheet('newbet');
      S.newBet.custom = true;
      renderSheet();
      break;
    case 'close':
      dismissSheet();
      break;
    case 'sweep':
      S.sheet.nav = [d.id];
      renderSheet();
      break;
    case 'subback':
      {
        const p = $('.sheet-pushed');
        if (p) {
          p.classList.add('out');
          setTimeout(() => {
            if (S.sheet) S.sheet.nav = [];
            renderSheet();
          }, 280);
        }
      }
      break;
    case 'join':
      joinSweep(d.id, d.r);
      renderAll();
      break;
    case 'draw':
      drawSweep(d.id);
      renderAll();
      break;
    case 'sweepchat':
      {
        const cid = sweepChat(d.id);
        renderAll();
        if (cid) openThread(cid);
      }
      break;
    case 'theme':
      setTheme(d.v);
      renderAll();
      break;
    case 'reset':
      resetDemo();
      break;
    case 'fx':
      S.expanded = d.id && S.expanded !== d.id ? d.id : null;
      renderAll();
      break;
    case 'organise':
      organiseParty(d.id);
      renderAll();
      break;
    case 'going':
      toggleGoing(d.id);
      renderAll();
      break;
    case 'partychat':
      {
        const cid = partyChat(d.id);
        renderAll();
        if (cid) openThread(cid);
      }
      break;
    case 'calendar':
      addToCalendar(d.id);
      break;
    case 'copy':
      {
        const b = FRIEND_BETS[+d.i],
          sel = fixture(b.matchId)?.sels.find(s => s.name === b.selection) || { name: b.selection, odds: b.odds };
        placeBet(b.matchId, sel);
        if (t.classList.contains('mini')) toast(`Copied ${b.who}'s bet`);
      }
      break;
    case 'thread':
      openThread(d.id);
      break;
    case 'back':
      closeThread();
      break;
    case 'custom':
      S.newBet.custom = !S.newBet.custom;
      renderSheet();
      break;
    case 'invite':
      S.newBet.invited.has(d.who) ? S.newBet.invited.delete(d.who) : S.newBet.invited.add(d.who);
      renderSheet();
      break;
    case 'rmvideo':
      URL.revokeObjectURL(S.newBet.video.url);
      S.newBet.video = null;
      renderSheet();
      break;
    case 'addresp':
      {
        const n = S.newBet,
          v = n.draftResp.replace(/\s+/g, ' ').trim();
        if (!v) break;
        if (n.responses.some(r => r.toLowerCase() === v.toLowerCase())) {
          fault('Already added');
          break;
        }
        if (n.responses.length >= 8) {
          fault('Eight answers max');
          break;
        }
        n.responses.push(v);
        n.draftResp = '';
        const i = $('[data-in=draftResp]');
        if (i) i.value = '';
        renderSheet();
      }
      break;
    case 'rmresp':
      S.newBet.responses.splice(+d.i, 1);
      renderSheet();
      break;
    case 'addphone':
      {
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
      }
      break;
    case 'rmphone':
      S.newBet.phones.splice(+d.i, 1);
      renderSheet();
      break;
    case 'create':
      if (createGroupBet()) {
        closeSheet();
        renderAll();
      } else renderSheet();
      break;
  }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'composer') {
    e.preventDefault();
    sendMessage();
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
    const stake = Math.min(1, Math.max(0, Math.round(+r.value * 20) / 20));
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

/* ===== Fit device to the window (desktop frame) ===== */
let scaleNow = 1;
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
addEventListener('resize', () => {
  fit();
  feedPager.layout(0);
  feedPager.fit();
  friendPager.layout(0);
  friendPager.fit();
  drawCharts();
});

/* ===== Boot ===== */
(() => {
  let saved = 'system';
  try {
    saved = localStorage.getItem('prpht-theme') || 'system';
  } catch {}
  const q = new URLSearchParams(location.search).get('theme');
  if (q === 'dark' || q === 'light') {
    S.theme = q;
    document.documentElement.dataset.theme = q;
  } else setTheme(saved);
  feedPager = new Pager($('#feed'), { wraps: true, onIndex: () => onFeedIndex() });
  friendPager = new Pager($('#fr-feed'));
  rebuildFeed();
  fit();
  $$('.page').forEach((p, n) => (p.inert = n !== 0));
  renderAll();
  anchorMap();
  useLayers();
  Background.start();
  /* Friends carousel moves itself along while it is the page on screen. */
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
  document.fonts?.ready.then(() => {
    renderAll();
    anchored = false;
    anchorMap();
  });
})();
