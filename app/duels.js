/* Beta only: Penalty Shootout, Plinko and Darts 101 against a friend, £1 each, winner takes £2.
   The server holds the stakes, drops the balls, lands the darts and settles (duel_* functions).
   It adds its own tiles to the Mini Games menu, so it loads after minis.js. */
function useDuels({ rpc, refresh }){
  const TITLES = { penalty: 'Penalty Shootout', plinko: 'Plinko', darts: 'Darts 101' };
  const LINES = { penalty: 'Five kicks each', plinko: 'Three balls each', darts: 'Race down from 101' };
  const RULES = {
    penalty: 'Pick where to shoot your five penalties and where to dive for theirs. A kick goes in if the keeper goes the other way. Most goals wins.',
    plinko: 'Drop three balls through the pegs. Highest total wins.',
    darts: 'Stop the sight across, then down, to throw. Get from 101 to exactly nought in the fewest darts. A dart that would take you below nought doesn’t count.' };
  const ICONS = {
    penalty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 19V5h20v14"/><circle cx="12" cy="15" r="3.5"/></svg>',
    plinko: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="4" r="2.6"/><circle cx="8" cy="11" r="1.4"/><circle cx="16" cy="11" r="1.4"/><circle cx="4" cy="18" r="1.4"/><circle cx="12" cy="18" r="1.4"/><circle cx="20" cy="18" r="1.4"/></svg>',
    darts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>' };
  const PRIZES = [50,10,30,5,100,5,30,10,50];
  const NUMBERS = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const SIDES = ['Left', 'Middle', 'Right'];

  let list = [], friends = [], box = null, game = null, at = null, busy = false, fetched = 0, timer = 0, raf = 0;
  let picks = [], col = 4, aim = null;

  const open_ = d => d.status === 'invited' || d.status === 'active';
  const mine = d => (d.status === 'invited' && !d.challenger) || (d.status === 'active' && !d.done);
  const found = () => list.find(d => d.id === at);
  const say = text => { const el = box?.querySelector('.du-say'); if (el) el.textContent = text; };
  const trouble = e => say(/insufficient/.test(e.message) ? 'Not enough balance' : e instanceof TypeError ? 'No connection. Try again.' : cap(e.message));
  const timeLeft = d => { const h = (new Date(d.deadline) - Date.now()) / 36e5; return h >= 1 ? `${Math.floor(h)}h left` : `${Math.max(1, Math.ceil(h * 60))}m left`; };
  const money_ = () => refresh().then(() => { renderBalances(); const el = box?.querySelector('.du-head span'); if (el) el.textContent = money(S.balance); }).catch(() => {});

  async function load(){
    fetched = Date.now();
    const [duels, inbox] = await Promise.all([rpc('duel_list'), rpc('inbox')]);
    list = duels || []; friends = inbox?.friends || [];
    badges();
  }

  /* ---- the menu tiles ---- */
  const menu = document.querySelector('.mm');
  const tiles = document.createElement('div'); tiles.className = 'du-tiles';
  tiles.innerHTML = '<h3>Head to head · £1</h3>' + Object.keys(TITLES).map(id =>
    `<button data-duel="${id}">${ICONS[id]}<b>${TITLES[id]}</b><small>${LINES[id]}</small><i hidden></i></button>`).join('');
  menu.appendChild(tiles);
  tiles.addEventListener('click', e => { const id = e.target.closest('[data-duel]')?.dataset.duel; if (id) open(id); });
  new MutationObserver(() => { if (!menu.hidden && Date.now() - fetched > 20000) load().catch(() => {}); })
    .observe(menu, { attributes: true, attributeFilter: ['hidden'] });

  function badges(){
    for (const b of tiles.querySelectorAll('[data-duel]')){
      const n = list.filter(d => d.game === b.dataset.duel && mine(d)).length, i = b.querySelector('i');
      i.hidden = !n; i.textContent = n;
      b.setAttribute('aria-label', `${TITLES[b.dataset.duel]}${n ? `, ${n} waiting for you` : ''}`);
    }
  }

  /* ---- lobby: challenge a friend, and the games under way ---- */
  const status = d => d.status === 'invited' ? (d.challenger ? 'Waiting for them to accept' : 'Has challenged you')
    : d.status === 'active' ? (d.done ? 'Waiting for their turn' : 'Your turn')
    : d.status === 'settled' ? (d.result === 'won' ? 'You won £2' : d.result === 'lost' ? 'You lost' : 'Tie, stakes returned')
    : cap(d.status);

  const row = d => {
    const btn = (act, label, kind = 'secondary') => `<button class="gbtn ${kind}" data-du="${act}" data-id="${d.id}">${label}</button>`;
    const acts = d.status === 'invited' ? (d.challenger ? btn('cancel', 'Cancel') : btn('decline', 'Decline') + btn('accept', 'Accept', 'primary'))
      : d.status === 'active' ? (d.done ? '' : btn('play', 'Play', 'primary'))
      : d.status === 'settled' ? btn('play', 'Result') : '';
    return `<li>${avatar(d.with_name, 34)}<div><b>${esc(d.with_name)}</b><small>${status(d)}${open_(d) ? ' · ' + timeLeft(d) : ''}</small></div>${acts}</li>`;
  };

  function lobby(){
    const here = list.filter(d => d.game === game), live = here.filter(open_).sort((a, b) => mine(b) - mine(a)),
      over = here.filter(d => d.status === 'settled').slice(0, 6);
    return `<p class="du-rules">${RULES[game]}</p>
      ${live.length ? `<h3>Under way</h3><ul>${live.map(row).join('')}</ul>` : ''}
      ${game === 'darts' ? '' : '<div class="du-acts"><button class="gbtn primary" data-du="solo">Play the computer · £1</button></div>'}
      <h3>Challenge a friend · £1</h3>
      ${friends.length ? `<ul>${friends.map(f => `<li>${avatar(f.name, 34)}<div><b>${esc(f.name)}</b><small>${esc(f.username)}</small></div>
          <button class="gbtn secondary" data-du="new" data-id="${f.id}">Challenge</button></li>`).join('')}</ul>`
        : '<p class="du-rules">Add a friend on the Friends page first.</p>'}
      ${over.length ? `<h3>Finished</h3><ul>${over.map(row).join('')}</ul>` : ''}`;
  }

  /* ---- penalties ---- */
  const goal = (cls, inner) => `<div class="du-goal ${cls}"><div class="du-net">${inner}</div></div>`;
  const dots = (from, label) => `<p class="du-kicks"><span>${label}</span>${[0,1,2,3,4].map(i =>
    `<i class="${picks.length === from + i ? 'now' : ''}">${picks[from + i] === undefined ? i + 1 : SIDES[picks[from + i]][0]}</i>`).join('')}</p>`;

  function penalty(d){
    if (d.status === 'active' && !d.done){
      const shooting = picks.length < 5, ready = picks.length === 10;
      return `<p class="du-big">${ready ? 'All picked' : shooting ? `Shot ${picks.length + 1} of 5: where are you putting it?` : `Save ${picks.length - 4} of 5: which way do you dive?`}</p>
        ${goal('', SIDES.map((s, i) => `<button data-du="pick" data-id="${i}" ${ready ? 'disabled' : ''}>${s}</button>`).join(''))}
        ${dots(0, 'Your shots')}${dots(5, 'Your dives')}
        <div class="du-acts"><button class="gbtn secondary" data-du="undo" ${picks.length ? '' : 'disabled'}>Undo</button>
        <button class="gbtn primary" data-du="send" ${ready ? '' : 'disabled'}>Lock them in</button></div>`;
    }
    const me = d.state, them = d.their_state;
    const kicks = (label, shots, dives, good) => `<h3>${label}</h3><ol class="du-kickrows">${shots.map((s, i) => {
      const scored = s !== dives[i];
      return `<li class="${scored === good ? 'good' : ''}"><span>${SIDES[s]}</span><b>${scored ? 'Goal' : 'Saved'}</b><span>keeper ${SIDES[dives[i]].toLowerCase()}</span></li>`; }).join('')}</ol>`;
    if (d.status !== 'settled' || !me || !them) return `<p class="du-big">Picks locked in. Waiting for ${esc(d.with_name)}.</p>`;
    return `<p class="du-big">${d.score} – ${d.their_score}</p>${kicks('Your shots', me.shots, them.dives, true)}${kicks(`${esc(d.with_name)}’s shots`, them.shots, me.dives, false)}`;
  }

  /* ---- plinko: the board is 180 wide, nine slots of 20; a ball's place is counted in half slots ---- */
  const px = pos => 10 + pos * 10, py = i => 14 + i * 18;
  const total = balls => (balls || []).reduce((a, b) => a + b.points, 0);

  function plinko(d){
    const balls = d.state?.balls || [], playing = d.status === 'active' && !d.done;
    let pegs = '';
    for (let i = 0; i < 8; i++) for (let p = i % 2; p <= 16; p += 2) pegs += `<circle cx="${px(p)}" cy="${py(i) + 9}" r="2"/>`;
    const slots = PRIZES.map((v, i) => `<g><rect x="${i * 20 + 1}" y="158" width="18" height="18" rx="3"/><text x="${i * 20 + 10}" y="170">${v}</text></g>`).join('');
    const landed = balls.map((b, n) => `<circle class="du-ball old" cx="${px(b.slot * 2)}" cy="${152 - balls.slice(0, n).filter(x => x.slot === b.slot).length * 7}" r="4"/>`).join('');
    const scores = (label, set) => `<p class="du-line"><span>${label}</span><b>${(set || []).map(b => b.points).join(' + ') || '0'} = ${total(set)}</b></p>`;
    return `<svg class="du-board" viewBox="0 0 180 180" role="img" aria-label="Plinko board">
        <g class="du-pegs">${pegs}</g><g class="du-slots">${slots}</g>${landed}
        ${playing ? `<circle class="du-ball" cx="${px(col * 2)}" cy="6" r="4.5"/>` : ''}</svg>
      ${playing ? `<div class="du-cols">${PRIZES.map((_, i) => `<button data-du="col" data-id="${i}" class="${i === col ? 'on' : ''}" aria-label="Drop from position ${i + 1}" aria-pressed="${i === col}">▼</button>`).join('')}</div>
        <div class="du-acts"><button class="gbtn primary" data-du="drop">Drop ball ${balls.length + 1} of 3</button></div>` : ''}
      ${scores('You', balls)}${d.their_state ? scores(esc(d.with_name), d.their_state.balls) : d.done ? `<p class="du-big">Waiting for ${esc(d.with_name)}.</p>` : ''}`;
  }

  async function fall(path){
    const ball = box?.querySelector('.du-ball:not(.old)'); if (!ball) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < path.length; i++){
      ball.setAttribute('cx', px(path[i])); ball.setAttribute('cy', i ? py(i - 1) + 18 : 6);
      await sleep(190);
    }
    await sleep(350);
  }

  /* ---- darts: the double ring's outer edge is 100 from the middle ---- */
  const ring = (r0, r1, a0, a1) => {
    const p = (r, a) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
    return `M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  const boardSVG = () => NUMBERS.map((n, i) => {
    const a0 = (i * 18 - 9) * Math.PI / 180, a1 = a0 + Math.PI / 10, dark = i % 2 === 0, mid = i * Math.PI / 10;
    const part = (r0, r1, fill) => `<path d="${ring(r0, r1, a0, a1)}" fill="${fill}"/>`;
    return part(14, 54, dark ? '#1b1b1b' : '#eadfc0') + part(66, 88, dark ? '#1b1b1b' : '#eadfc0')
      + part(54, 66, dark ? '#c22f2f' : '#1f7a46') + part(88, 100, dark ? '#c22f2f' : '#1f7a46')
      + `<text x="${(111 * Math.sin(mid)).toFixed(1)}" y="${(-111 * Math.cos(mid) + 4).toFixed(1)}">${n}</text>`;
  }).join('') + '<circle r="14" fill="#1f7a46"/><circle r="6" fill="#c22f2f"/>';

  function darts(d){
    const throws = d.state?.throws || [], left = d.state?.left ?? 101, playing = d.status === 'active' && !d.done;
    const marks = throws.slice(-3).map(t => `<circle class="du-dart" cx="${t.x * 100}" cy="${t.y * 100}" r="4"/>`).join('');
    const last = throws[throws.length - 1];
    const them = d.their_state;
    const summary = s => !s?.throws?.length ? 'No darts thrown' : s.left === 0 ? `Out in ${s.throws.length} darts` : `${s.left} left after ${s.throws.length}`;
    return `<p class="du-big">${left === 0 ? `Out in ${throws.length} darts` : `${left} left`}</p>
      <p class="du-line center">${last ? `Dart ${throws.length}: ${last.label}${last.bust ? ', too many' : `, ${last.points}`}` : 'Thirty darts at most'}</p>
      <svg class="du-board dart" viewBox="-122 -122 244 244" data-du="${playing ? 'aim' : ''}" role="img" aria-label="Dartboard">${boardSVG()}${marks}
        ${playing ? '<line class="du-sight x" x1="0" y1="-118" x2="0" y2="118"/><line class="du-sight y" x1="-118" y1="0" x2="118" y2="0"/>' : ''}</svg>
      ${playing ? '<div class="du-acts"><button class="gbtn primary" data-du="aim">Stop across</button></div>' : ''}
      ${d.status === 'settled' ? `<p class="du-line"><span>You</span><b>${summary(d.state)}</b></p><p class="du-line"><span>${esc(d.with_name)}</span><b>${summary(them)}</b></p>`
        : d.done ? `<p class="du-big">Waiting for ${esc(d.with_name)}.</p>` : ''}`;
  }

  /* The sight sweeps across until stopped, then down. */
  function sweep(){
    cancelAnimationFrame(raf);
    const d = found();
    if (game !== 'darts' || !d || d.status !== 'active' || d.done) return;
    aim = { x: null, start: performance.now(), now: 0 };
    const tick = t => {
      const x = box?.querySelector('.du-sight.x'), y = box?.querySelector('.du-sight.y'); if (!x) return;
      const v = Math.sin((t - aim.start) / (aim.x === null ? 330 : 290)) * 1.05;
      aim.now = v;
      if (aim.x === null){ x.setAttribute('x1', v * 100); x.setAttribute('x2', v * 100); y.style.visibility = 'hidden'; }
      else { y.style.visibility = ''; y.setAttribute('y1', v * 100); y.setAttribute('y2', v * 100); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function throwAim(){
    if (busy || !aim) return;
    if (aim.x === null){
      aim.x = aim.now; aim.start = performance.now();
      box.querySelector('button[data-du="aim"]').textContent = 'Throw';
      return;
    }
    cancelAnimationFrame(raf);
    move({ x: +aim.x.toFixed(3), y: +aim.now.toFixed(3) });
  }

  /* ---- one screen ---- */
  function paint(){
    if (!box) return;
    cancelAnimationFrame(raf);
    const d = at && found();
    if (at && !d) at = null;
    box.querySelector('.du-head b').textContent = at ? `${TITLES[game]} v ${d.with_name}` : TITLES[game];
    box.querySelector('.du-head button').textContent = at ? '‹ Back' : 'Done';
    box.querySelector('.du-body').innerHTML = !at ? lobby() : { penalty, plinko, darts }[game](d)
      + (d.solo && game !== 'darts' && d.status === 'settled' ? `<p class="du-big">${status(d)}</p><div class="du-acts"><button class="gbtn primary" data-du="solo">Play again · £1</button></div>` : '');
    if (at) sweep();
  }

  async function act(fn){
    if (busy) return;
    busy = true; say('');
    box?.classList.add('busy');
    try { await fn(); }
    catch (e){ busy = false; box?.classList.remove('busy'); paint(); return trouble(e); }
    busy = false; box?.classList.remove('busy');
  }

  // a move carries the count of moves made, so asking again after a lost reply never plays twice
  const move = what => act(async () => {
    const d = found(), args = { p_id: d.id, p_move: what, p_step: d.step };
    let v;
    try { v = await rpc('duel_play', args); }
    catch (e){ if (!(e instanceof TypeError)) throw e; await sleep(800); v = await rpc('duel_play', args); }
    if (game === 'plinko') await fall(v.state.balls[v.state.balls.length - 1].path);
    Object.assign(d, v); picks = []; badges(); paint();
    if (v.status === 'settled') money_();
  });

  function click(e){
    const b = e.target.closest('[data-du]'); if (!b || b.disabled) return;
    const what = b.dataset.du, id = b.dataset.id;
    if (what === 'close') return at ? (at = null, picks = [], say(''), paint()) : close();
    if (busy) return;
    if (what === 'aim') return throwAim();
    if (what === 'pick'){ if (picks.length < 10) picks.push(+id); return paint(); }
    if (what === 'undo'){ picks.pop(); return paint(); }
    if (what === 'send') return move({ shots: picks.slice(0, 5), dives: picks.slice(5) });
    if (what === 'col'){ col = +id; return paint(); }
    if (what === 'drop') return move({ col });
    if (what === 'play'){ at = +id; picks = []; say(''); return paint(); }
    if (what === 'solo') return solo();
    if (what === 'new') return act(async () => {
      await rpc('duel_challenge', { p_user: id, p_game: game, p_key: crypto.randomUUID() });
      await load(); paint(); say('Challenge sent. It lapses in 24 hours.');
    });
    act(async () => {
      if (what === 'cancel') await rpc('duel_cancel', { p_id: +id });
      else await rpc('duel_respond', { p_id: +id, p_accept: what === 'accept' });
      await load(); await money_();
      if (what === 'accept' && found_(+id)?.status === 'active'){ at = +id; picks = []; }
      paint();
    });
  }
  const found_ = id => list.find(d => d.id === id);

  // against the computer: the same key on a retry, and an unfinished game is handed back rather than staked again
  const solo = () => act(async () => {
    const args = { p_game: game, p_stake: 100, p_key: crypto.randomUUID() };
    let id;
    try { id = await rpc('solo_start', args); }
    catch (e){ if (!(e instanceof TypeError)) throw e; await sleep(800); id = await rpc('solo_start', args); }
    await load(); at = id; picks = []; paint(); money_();
  });

  function close(){ cancelAnimationFrame(raf); clearInterval(timer); box?.remove(); box = null; at = null; picks = []; busy = false; }

  function open(which){
    if (box) return;
    game = which; at = null; picks = [];
    box = document.createElement('div');
    box.className = 'ov du'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', TITLES[game]);
    box.innerHTML = `<div class="du-head"><button data-du="close">Done</button><b></b><span class="js-bal">${money(S.balance)}</span></div>
      <p class="du-say" role="status"></p><div class="du-body"></div>`;
    box.addEventListener('click', click);
    document.querySelector('#sheets').parentElement.appendChild(box);
    paint();
    load().then(paint).catch(trouble);
    // their moves arrive by asking; never redraw under a turn being taken
    timer = setInterval(() => {
      const d = at && found();
      if (busy || document.hidden || (d && d.status === 'active' && !d.done)) return;
      const before = JSON.stringify(list);
      load().then(() => { if (JSON.stringify(list) !== before){ paint(); money_(); } }).catch(() => {});
    }, 8000);
    box.querySelector('[data-du="close"]').focus({ preventScroll: true });
  }

  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  const style = document.createElement('style');
  style.textContent = `
    .du-tiles{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    .du-tiles h3{grid-column:1/-1;margin:6px 2px -2px;font-size:.7647rem;color:var(--label2)}
    .mm .du-tiles button{position:relative;min-height:104px;padding:10px 4px}
    .mm .du-tiles b{font-size:.7647rem}
    .du-tiles i{position:absolute;right:8px;top:8px;display:grid;place-items:center;min-width:22px;height:22px;border-radius:11px;background:var(--red);color:#fff;font-style:normal;font-weight:900;font-size:.6471rem}
    .du-tiles i[hidden]{display:none}
    .du{z-index:40;display:flex;flex-direction:column;background:var(--sys-bg,var(--bg));color:var(--label);padding-top:var(--safe-top);padding-bottom:var(--safe-bot)}
    .du.busy .du-body{opacity:.75}
    .du-head{display:grid;grid-template-columns:minmax(64px,1fr) auto minmax(64px,1fr);gap:6px;align-items:center;padding:4px 16px}
    .du-head button{justify-self:start;white-space:nowrap;min-height:44px;min-width:44px;color:var(--brand-text);font-weight:700}
    .du-head b{min-width:0;text-align:center;font-size:.8235rem;line-height:1.25}
    .du-head span{justify-self:end;font-weight:900}
    .du-say{margin:0;padding:0 16px;min-height:1.4em;text-align:center;font-weight:700;font-size:.8235rem}
    .du-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 20px;width:100%;max-width:440px;margin:0 auto}
    .du-body h3{margin:16px 2px 6px;font-size:.7647rem;color:var(--label2)}
    .du-rules{margin:0 2px;font-size:.7647rem;line-height:1.5;color:var(--label2)}
    .du-body ul{margin:0;padding:0;list-style:none;border-radius:16px;background:var(--cell)}
    .du-body ul li{display:flex;align-items:center;gap:10px;padding:10px 12px;border-top:1px solid var(--sep)}
    .du-body ul li:first-child{border-top:0}
    .du-body ul li div{flex:1;min-width:0}
    .du-body ul li b{display:block;font-size:.8235rem}.du-body ul li small{font-size:.6471rem;color:var(--label2)}
    .du-body ul .gbtn{flex:none;width:auto;min-height:40px;padding:6px 12px;font-size:.7059rem}
    .du-big{margin:8px 0 10px;text-align:center;font-weight:900;font-size:1.0588rem}
    .du-acts{display:flex;gap:8px;margin:14px 0}.du-acts .gbtn{flex:1}
    .du-line{display:flex;justify-content:space-between;margin:8px 4px 0;font-size:.8235rem}.du-line.center{justify-content:center;color:var(--label2);margin:0 0 6px}
    .du-goal{padding:8px 8px 0;border:6px solid #fff;border-bottom:0;border-radius:8px 8px 0 0;background:#2f7d3b;box-shadow:0 0 0 1px var(--sep)}
    .du-net{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;height:150px;padding-bottom:8px}
    .du-net button{display:grid;place-items:center;text-align:center;padding:0;border-radius:8px;border:1px dashed rgba(255,255,255,.7);background:repeating-linear-gradient(45deg,transparent 0 9px,rgba(255,255,255,.14) 9px 10px),repeating-linear-gradient(-45deg,transparent 0 9px,rgba(255,255,255,.14) 9px 10px);color:#fff;font-weight:900}
    .du-net button:active:not(:disabled){background-color:rgba(255,255,255,.3)}
    .du-kicks{display:flex;align-items:center;gap:6px;margin:12px 0 0}.du-kicks span{flex:1;font-size:.7647rem;color:var(--label2)}
    .du-kicks i{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--cell);font-style:normal;font-weight:900;font-size:.7647rem}
    .du-kicks i.now{box-shadow:0 0 0 2px var(--brand-text)}
    .du-kickrows{margin:0;padding:0;list-style:none}
    .du-kickrows li{display:grid;grid-template-columns:1fr 1fr 1.4fr;margin-top:4px;padding:8px 12px;border-radius:10px;background:var(--cell);font-size:.7647rem}
    .du-kickrows li.good{background:var(--accent);color:#141b02}
    .du-kickrows b{text-align:center}.du-kickrows span:last-child{text-align:right}
    .du-board{display:block;width:100%;max-height:52vh}
    .du-pegs circle{fill:var(--label2)}
    .du-slots rect{fill:var(--cell);stroke:var(--sep)}.du-slots text{fill:var(--label);font-size:7px;font-weight:900;text-anchor:middle}
    .du-ball{fill:var(--accent);stroke:#141b02;stroke-width:1;transition:cx .18s ease-in,cy .18s ease-in}
    .du-cols{display:grid;grid-template-columns:repeat(9,1fr)}
    .du-cols button{min-height:40px;color:var(--label2)}.du-cols button.on{color:var(--brand-text);font-size:1.2rem}
    .du-board.dart{max-width:340px;margin:0 auto;touch-action:manipulation}
    .du-board.dart text{fill:var(--label);font-size:11px;font-weight:900;text-anchor:middle}
    .du-dart{fill:#ffd60a;stroke:#000;stroke-width:1.5}
    .du-sight{stroke:var(--accent);stroke-width:2;pointer-events:none}`;
  document.head.appendChild(style);
  return { open, solo: which => { open(which); solo(); } };
}
