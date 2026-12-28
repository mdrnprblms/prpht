/* Beta only: Penalty Shootout, Plinko and Darts 101 against a friend, £1 each, winner takes £2.
   The server holds the stakes, drops the balls, lands the darts and settles (duel_* functions).
   It adds its own tiles to the Mini Games menu, so it loads after minis.js. */
function useDuels({ rpc, refresh }) {
  const TITLES = { penalty: 'Penalty Shootout', plinko: 'Plinko', darts: 'Darts 101' };
  const LINES = { penalty: 'Five kicks each', plinko: 'Three balls each', darts: 'Race down from 101' };
  const RULES = {
    penalty:
      'Take turns: five shots each, with the other player in goal. A kick goes in if the keeper goes the other way. Most goals wins.',
    plinko:
      'Choose where to let go. The ball bounces its own way down, so no two drops are alike. Three balls each, highest total wins.',
    darts:
      'Stop the sight across, then down, to throw. Get from 101 to exactly nought in the fewest darts. A dart that would take you below nought doesn’t count.',
  };
  const ICONS = {
    penalty:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 19V5h20v14"/><circle cx="12" cy="15" r="3.5"/></svg>',
    plinko:
      '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="4" r="2.6"/><circle cx="8" cy="11" r="1.4"/><circle cx="16" cy="11" r="1.4"/><circle cx="4" cy="18" r="1.4"/><circle cx="12" cy="18" r="1.4"/><circle cx="20" cy="18" r="1.4"/></svg>',
    darts:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  };
  const PRIZES = [50, 10, 30, 5, 100, 5, 30, 10, 50];
  const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const SIDES = ['Left', 'Middle', 'Right'];

  let list = [],
    friends = [],
    box = null,
    game = null,
    at = null,
    busy = false,
    fetched = 0,
    timer = 0,
    raf = 0;
  let aimX = 90,
    aim = null;

  const open_ = d => d.status === 'invited' || d.status === 'active';
  const mine = d => (d.status === 'invited' && !d.challenger) || (d.status === 'active' && !d.done);
  const found = () => list.find(d => d.id === at);
  const say = text => {
    const el = box?.querySelector('.du-say');
    if (el) el.textContent = text;
  };
  const trouble = e =>
    say(
      /insufficient/.test(e.message)
        ? 'Not enough balance'
        : e instanceof TypeError
          ? 'No connection. Try again.'
          : cap(e.message),
    );
  const timeLeft = d => {
    const h = (new Date(d.deadline) - Date.now()) / 36e5;
    return h >= 1 ? `${Math.floor(h)}h left` : `${Math.max(1, Math.ceil(h * 60))}m left`;
  };
  const money_ = () =>
    refresh()
      .then(() => {
        renderBalances();
        const el = box?.querySelector('.du-head span');
        if (el) el.textContent = money(S.balance);
      })
      .catch(() => {});

  async function load() {
    fetched = Date.now();
    const [duels, inbox] = await Promise.all([rpc('duel_list'), rpc('inbox')]);
    list = duels || [];
    friends = inbox?.friends || [];
    badges();
  }

  /* ---- the menu tiles ---- */
  const menu = document.querySelector('.mm');
  const tiles = document.createElement('div');
  tiles.className = 'du-tiles';
  tiles.innerHTML =
    '<h3>Head to head · £1</h3>' +
    Object.keys(TITLES)
      .map(
        id =>
          `<button data-duel="${id}">${ICONS[id]}<b>${TITLES[id]}</b><small>${LINES[id]}</small><i hidden></i></button>`,
      )
      .join('');
  menu.appendChild(tiles);
  tiles.addEventListener('click', e => {
    const id = e.target.closest('[data-duel]')?.dataset.duel;
    if (id) open(id);
  });
  new MutationObserver(() => {
    if (!menu.hidden && Date.now() - fetched > 20000) load().catch(() => {});
  }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });

  function badges() {
    for (const b of tiles.querySelectorAll('[data-duel]')) {
      const n = list.filter(d => d.game === b.dataset.duel && mine(d)).length,
        i = b.querySelector('i');
      i.hidden = !n;
      i.textContent = n;
      b.setAttribute('aria-label', `${TITLES[b.dataset.duel]}${n ? `, ${n} waiting for you` : ''}`);
    }
  }

  /* ---- lobby: challenge a friend, and the games under way ---- */
  const status = d =>
    d.status === 'invited'
      ? d.challenger
        ? 'Waiting for them to accept'
        : 'Has challenged you'
      : d.status === 'active'
        ? d.done
          ? 'Waiting for their turn'
          : 'Your turn'
        : d.status === 'settled'
          ? d.result === 'won'
            ? 'You won £2.00'
            : d.result === 'lost'
              ? 'You lost'
              : 'Tie, stakes returned'
          : cap(d.status);

  const row = d => {
    const btn = (act, label, kind = 'secondary') =>
      `<button class="gbtn ${kind}" data-du="${act}" data-id="${d.id}">${label}</button>`;
    const acts =
      d.status === 'invited'
        ? d.challenger
          ? btn('cancel', 'Cancel')
          : btn('accept', 'Accept', 'primary') + btn('decline', 'Decline')
        : d.status === 'active'
          ? d.done
            ? ''
            : btn('play', 'Play', 'primary')
          : d.status === 'settled'
            ? btn('play', 'Result')
            : '';
    return `<li>${avatar(d.with_name, 34)}<div><b>${esc(d.with_name)}</b><small>${status(d)}${open_(d) ? ' · ' + timeLeft(d) : ''}</small></div>${acts && `<span class="du-btns">${acts}</span>`}</li>`;
  };

  function lobby() {
    const here = list.filter(d => d.game === game),
      live = here.filter(open_).sort((a, b) => mine(b) - mine(a)),
      over = here.filter(d => d.status === 'settled').slice(0, 6);
    return `<p class="du-rules">${RULES[game]}</p>
      ${live.length ? `<h3>Under way</h3><ul>${live.map(row).join('')}</ul>` : ''}
      ${game === 'darts' ? '' : '<div class="du-acts"><button class="gbtn primary" data-du="solo">Play the computer · £1.00</button></div>'}
      <h3>Challenge a friend · £1</h3>
      ${
        friends.length
          ? `<ul>${friends
              .map(
                f => `<li>${avatar(f.name, 34)}<div><b>${esc(f.name)}</b><small>${esc(f.username)}</small></div>
          <button class="gb" data-du="new" data-id="${f.id}">Challenge · £1.00</button></li>`,
              )
              .join('')}</ul>`
          : '<p class="du-rules">Add a friend on the Friends page first.</p>'
      }
      ${over.length ? `<h3>Finished</h3><ul>${over.map(row).join('')}</ul>` : ''}`;
  }

  /* ---- penalties: a pitch, a keeper and a ball; every kick is played out ---- */
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scored = k => k.dive !== null && k.dive !== undefined && k.shot !== k.dive;
  const known = d => d.pen.mine.filter(k => k.dive !== null).length;
  const seen = (d, n) => {
    const key = 'prpht-pen-' + d.id;
    try {
      if (n === undefined) return +localStorage.getItem(key) || 0;
      localStorage.setItem(key, n);
    } catch {
      return n === undefined ? known(d) : 0;
    }
  };

  function pitch(tap) {
    let net = '';
    for (let x = 42; x < 270; x += 12) net += `<line x1="${x}" y1="30" x2="${x}" y2="140"/>`;
    for (let y = 42; y < 140; y += 12) net += `<line x1="30" y1="${y}" x2="270" y2="${y}"/>`;
    const zones = tap
      ? SIDES.map(
          (side, i) =>
            `<rect class="du-zone" data-du="kick" data-id="${i}" x="${33 + i * 79}" y="33" width="76" height="104" rx="8"/>`,
        ).join('')
      : '';
    return `<svg class="du-pitch" viewBox="0 0 300 200" role="img" aria-label="Goal, keeper and ball">
      <rect width="300" height="200" rx="14" fill="#2f7d3b"/><rect y="140" width="300" height="60" fill="#276a32"/>
      <path d="M8 200 L40 140 H260 L292 200" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
      <g class="du-netting">${net}</g>
      <path d="M30 140 V30 H270 V140" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <g class="du-keeper"><g stroke="#ffd60a" stroke-width="9" stroke-linecap="round" fill="none"><path d="M140 100 L120 78"/><path d="M160 100 L180 78"/></g>
        <g stroke="#141b02" stroke-width="9" stroke-linecap="round"><path d="M144 122 L138 140"/><path d="M156 122 L162 140"/></g>
        <rect x="137" y="92" width="26" height="34" rx="9" fill="#ffd60a"/><circle cx="150" cy="80" r="11" fill="#e8b48c"/>
        <circle cx="118" cy="76" r="6" fill="#fff"/><circle cx="182" cy="76" r="6" fill="#fff"/></g>
      <circle cx="150" cy="178" r="2" fill="#fff"/>
      <g class="du-shot"><circle cx="150" cy="176" r="10" fill="#fff" stroke="#141b02" stroke-width="1.500"/><path d="M150 171 l5 4 -2 6 h-6 l-2 -6 z" fill="#141b02"/></g>
      ${zones}<text class="du-call" x="150" y="166"></text></svg>`;
  }

  /* One kick: dive is null while nobody has gone in goal for it yet. */
  async function animate(shot, dive) {
    const root = box?.querySelector('.du-pitch');
    if (!root) return;
    const ball = root.querySelector('.du-shot'),
      keeper = root.querySelector('.du-keeper'),
      call = root.querySelector('.du-call');
    for (const el of [ball, keeper]) el.getAnimations().forEach(a => a.cancel());
    call.textContent = '';
    const open = dive === null || dive === undefined,
      saved = !open && shot === dive;
    const x = [-74, 0, 74][shot],
      quick = still();
    const to = (tx, ty, size) => `translate(${tx}px,${ty}px) scale(${size})`;
    const leap = open
      ? null
      : [
          'translate(-62px,4px) rotate(-64deg)',
          'translate(0px,-16px) rotate(0deg)',
          'translate(62px,4px) rotate(64deg)',
        ][dive];
    const fly = saved
      ? [
          { transform: to(0, 0, 1) },
          { transform: to(x, -86, 0.72), offset: 0.7 },
          { transform: to(x * 1.12, -48, 0.8) },
        ]
      : [
          { transform: to(0, 0, 1) },
          { transform: to(x, shot === 1 ? -112 : -104, 0.62), offset: 0.8 },
          { transform: to(x, -96, 0.62) },
        ];
    const time = quick ? 1 : 750;
    const moves = [ball.animate(fly, { duration: time, easing: 'ease-out', fill: 'forwards' })];
    if (leap)
      moves.push(
        keeper.animate([{ transform: 'translate(0px,0px) rotate(0deg)' }, { transform: leap }], {
          duration: quick ? 1 : 420,
          delay: quick ? 0 : 140,
          easing: 'ease-out',
          fill: 'forwards',
        }),
      );
    await Promise.all(moves.map(a => a.finished.catch(() => {})));
    call.textContent = open ? 'Shot placed' : saved ? 'SAVED!' : 'GOAL!';
    call.classList.toggle('in', !open && !saved);
    if (!open && !saved && !quick)
      root
        .querySelector('.du-netting')
        .animate(
          [
            { transform: 'translateY(0px)' },
            { transform: 'translateY(-4px)' },
            { transform: 'translateY(2px)' },
            { transform: 'translateY(0px)' },
          ],
          { duration: 320 },
        );
    await sleep(open ? 420 : 850);
  }

  const tally = (label, kicks, mineShots) =>
    `<p class="du-kicks"><span>${label}</span>${[0, 1, 2, 3, 4]
      .map(i => {
        const k = kicks[i],
          done = k && k.dive !== null;
        const cls = !k ? '' : !done ? 'placed' : scored(k) ? 'goal' : 'miss';
        const word = !k ? `kick ${i + 1} to come` : !done ? 'waiting for the keeper' : scored(k) ? 'goal' : 'saved';
        return `<i class="${cls}" aria-label="${word}">${!k ? i + 1 : !done ? SIDES[k.shot][0] : scored(k) ? '●' : '✕'}</i>`;
      })
      .join('')}</p>`;

  function penalty(d) {
    const pen = d.pen || { turn: null, mine: [], faced: [] },
      turn = d.status === 'active' ? pen.turn : null;
    const them = esc(d.with_name);
    const head =
      turn === 'shots'
        ? `Shot ${pen.mine.length + 1} of 5: where are you putting it?`
        : turn === 'dives'
          ? `${them} is shooting. Save ${pen.faced.length + 1} of 5: which way do you dive?`
          : d.status === 'settled'
            ? `${d.score} – ${d.their_score}`
            : pen.waiting_on === 'dives'
              ? `Waiting for ${them} to get in goal`
              : pen.waiting_on === 'shots'
                ? `Waiting for ${them} to take their five`
                : cap(d.status);
    const goals = list => list.filter(scored).length;
    return `<p class="du-big">${head}</p>${pitch(!!turn)}
      ${turn ? `<div class="du-acts">${SIDES.map((side, i) => `<button class="gbtn secondary" data-du="kick" data-id="${i}">${turn === 'shots' ? 'Shoot' : 'Dive'} ${side.toLowerCase()}</button>`).join('')}</div>` : ''}
      ${tally(`You · ${goals(pen.mine)}`, pen.mine)}${tally(`${them} · ${goals(pen.faced)}`, pen.faced)}
      ${
        !turn && known(d)
          ? `<div class="du-acts"><button class="gbtn secondary" data-du="watch" data-id="mine">Watch your shots</button>
        ${pen.faced.length ? '<button class="gbtn secondary" data-du="watch" data-id="faced">Watch theirs</button>' : ''}</div>`
          : ''
      }`;
  }

  /* Your shots play out the first time you see where their keeper went. */
  function replay(kicks, from) {
    return act(async () => {
      for (const k of kicks.slice(from)) {
        if (!box || at === null) break;
        say('');
        await animate(k.shot, k.dive);
      }
      paint();
    });
  }
  function catchUp() {
    const d = at && found();
    if (busy || !d || d.game !== 'penalty' || !d.pen) return;
    const had = seen(d),
      now = known(d);
    if (now <= had) return;
    seen(d, now);
    replay(
      d.pen.mine.filter(k => k.dive !== null),
      had,
    );
  }

  const kick = i =>
    act(async () => {
      const d = found(),
        shooting = d.pen.turn === 'shots';
      const v = await send(shooting ? { shot: i } : { dive: i });
      const k = (shooting ? v.pen.mine : v.pen.faced)[(shooting ? d.pen.mine : d.pen.faced).length];
      if (k) await animate(k.shot, k.dive);
      Object.assign(d, v);
      if (shooting) seen(d, known(d));
      badges();
      paint();
      if (v.status === 'settled') money_();
    });

  /* ---- plinko: the server simulates each ball; this replays its path ---- */
  const total = balls => (balls || []).reduce((a, b) => a + b.points, 0);
  const clamp = x => Math.max(5, Math.min(175, x));

  function plinko(d) {
    const balls = d.state?.balls || [],
      playing = d.status === 'active' && !d.done;
    const locked = !!d.solo && balls.length > 0; // against the computer you aim once
    if (locked) aimX = balls[0].x;
    let pegs = '';
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 9 - (i % 2); k++)
        pegs += `<circle cx="${10 + (i % 2) * 10 + 20 * k}" cy="${30 + 16 * i}" r="2"/>`;
    const slots = PRIZES.map(
      (v, i) =>
        `<g data-slot="${i}"><rect x="${i * 20 + 1}" y="160" width="18" height="18" rx="3"/><text x="${i * 20 + 10}" y="172">${v}</text></g>`,
    ).join('');
    const walls = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `<line x1="${i * 20}" y1="152" x2="${i * 20}" y2="160"/>`).join('');
    const landed = balls
      .map(
        (b, n) =>
          `<circle class="du-ball old" cx="${b.slot * 20 + 10}" cy="${155 - balls.slice(0, n).filter(x => x.slot === b.slot).length * 7}" r="3.800"/>`,
      )
      .join('');
    const scores = (label, set) =>
      `<p class="du-line"><span>${label}</span><b>${(set || []).map(b => b.points).join(' + ') || '0'} = ${total(set)}</b></p>`;
    return `<svg class="du-board ${playing && !locked ? 'aiming' : ''}" viewBox="0 0 180 180" role="img" aria-label="Plinko board">
        <g class="du-pegs">${pegs}</g><g class="du-walls">${walls}</g><g class="du-slots">${slots}</g>${landed}
        ${playing ? `<line class="du-guide" x1="${aimX}" y1="12" x2="${aimX}" y2="26"/><circle class="du-ball live" cx="${aimX}" cy="8" r="3.800"/>` : ''}</svg>
      ${playing && d.solo ? `<p class="du-rules">${locked ? 'All three balls drop from your first spot. The computer uses it too.' : 'Aim once: all three balls drop from here, yours and the computer’s.'}</p>` : ''}
      ${
        playing
          ? `${locked ? '' : `<input class="du-slide" type="range" min="5" max="175" step="1" value="${aimX}" aria-label="Where to drop the ball">`}
        <div class="du-acts"><button class="gbtn primary" data-du="drop">Drop ball ${balls.length + 1} of 3</button></div>`
          : ''
      }
      ${scores('You', balls)}${d.their_state ? scores(esc(d.with_name), d.their_state.balls) : d.done ? `<p class="du-big">Waiting for ${esc(d.with_name)}.</p>` : ''}`;
  }

  function setAim(x) {
    aimX = Math.round(clamp(x));
    box.querySelector('.du-ball.live')?.setAttribute('cx', aimX);
    const guide = box.querySelector('.du-guide'),
      slide = box.querySelector('.du-slide');
    if (guide) {
      guide.setAttribute('x1', aimX);
      guide.setAttribute('x2', aimX);
    }
    if (slide) slide.value = aimX;
  }
  function drag(e) {
    const svg = e.target.closest?.('.du-board.aiming');
    if (!svg || busy || (e.type === 'pointermove' && !e.buttons)) return;
    const r = svg.getBoundingClientRect(),
      side = Math.min(r.width, r.height); // the board is square, centred
    setAim(((e.clientX - r.left - (r.width - side) / 2) * 180) / side);
  }

  /* The path comes as thirty points a second. */
  async function fall(b) {
    const ball = box?.querySelector('.du-ball.live');
    if (!ball) return;
    const path = b.path;
    box.querySelector('.du-guide')?.remove();
    if (!still())
      await new Promise(done => {
        const start = performance.now();
        const frame = t => {
          const at_ = ((t - start) / 1000) * 30,
            i = Math.floor(at_);
          if (i >= path.length - 1 || !ball.isConnected) return done();
          const f = Math.max(0, at_ - i),
            [x0, y0] = path[Math.max(0, i)],
            [x1, y1] = path[Math.max(0, i) + 1];
          ball.setAttribute('cx', x0 + (x1 - x0) * f);
          ball.setAttribute('cy', y0 + (y1 - y0) * f);
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      });
    ball.setAttribute('cx', b.slot * 20 + 10);
    ball.setAttribute('cy', 155);
    box.querySelector(`[data-slot="${b.slot}"]`)?.classList.add('hit');
    say(`${b.points} points`);
    await sleep(700);
  }

  /* ---- darts: the double ring's outer edge is 100 from the middle ---- */
  const ring = (r0, r1, a0, a1) => {
    const p = (r, a) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
    return `M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`;
  };
  const boardSVG = () =>
    NUMBERS.map((n, i) => {
      const a0 = ((i * 18 - 9) * Math.PI) / 180,
        a1 = a0 + Math.PI / 10,
        dark = i % 2 === 0,
        mid = (i * Math.PI) / 10;
      const part = (r0, r1, fill) => `<path d="${ring(r0, r1, a0, a1)}" fill="${fill}"/>`;
      return (
        part(14, 54, dark ? '#1b1b1b' : '#eadfc0') +
        part(66, 88, dark ? '#1b1b1b' : '#eadfc0') +
        part(54, 66, dark ? '#c22f2f' : '#1f7a46') +
        part(88, 100, dark ? '#c22f2f' : '#1f7a46') +
        `<text x="${(111 * Math.sin(mid)).toFixed(1)}" y="${(-111 * Math.cos(mid) + 4).toFixed(1)}">${n}</text>`
      );
    }).join('') + '<circle r="14" fill="#1f7a46"/><circle r="6" fill="#c22f2f"/>';

  function darts(d) {
    const throws = d.state?.throws || [],
      left = d.state?.left ?? 101,
      playing = d.status === 'active' && !d.done;
    const marks = throws
      .slice(-3)
      .map(t => `<circle class="du-dart" cx="${t.x * 100}" cy="${t.y * 100}" r="4"/>`)
      .join('');
    const last = throws[throws.length - 1];
    const them = d.their_state;
    const summary = s =>
      !s?.throws?.length
        ? 'No darts thrown'
        : s.left === 0
          ? `Out in ${s.throws.length} darts`
          : `${s.left} left after ${s.throws.length}`;
    return `<p class="du-big">${left === 0 ? `Out in ${throws.length} darts` : `${left} left`}</p>
      <p class="du-line center">${last ? `Dart ${throws.length}: ${last.label}${last.bust ? ', too many' : `, ${last.points}`}` : 'Thirty darts at most'}</p>
      <svg class="du-board dart" viewBox="-122 -122 244 244" data-du="${playing ? 'aim' : ''}" role="img" aria-label="Dartboard">${boardSVG()}${marks}
        ${playing ? '<line class="du-sight x" x1="0" y1="-118" x2="0" y2="118"/><line class="du-sight y" x1="-118" y1="0" x2="118" y2="0"/>' : ''}</svg>
      ${playing ? '<div class="du-acts"><button class="gbtn primary" data-du="aim">Stop across</button></div>' : ''}
      ${
        d.status === 'settled'
          ? `<p class="du-line"><span>You</span><b>${summary(d.state)}</b></p><p class="du-line"><span>${esc(d.with_name)}</span><b>${summary(them)}</b></p>`
          : d.done
            ? `<p class="du-big">Waiting for ${esc(d.with_name)}.</p>`
            : ''
      }`;
  }

  /* The sight sweeps across until stopped, then down. */
  function sweep() {
    cancelAnimationFrame(raf);
    const d = found();
    if (game !== 'darts' || !d || d.status !== 'active' || d.done) return;
    aim = { x: null, start: performance.now(), now: 0 };
    const tick = t => {
      const x = box?.querySelector('.du-sight.x'),
        y = box?.querySelector('.du-sight.y');
      if (!x) return;
      const v = Math.sin((t - aim.start) / (aim.x === null ? 330 : 290)) * 1.05;
      aim.now = v;
      if (aim.x === null) {
        x.setAttribute('x1', v * 100);
        x.setAttribute('x2', v * 100);
        y.style.visibility = 'hidden';
      } else {
        y.style.visibility = '';
        y.setAttribute('y1', v * 100);
        y.setAttribute('y2', v * 100);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function throwAim() {
    if (busy || !aim) return;
    if (aim.x === null) {
      aim.x = aim.now;
      aim.start = performance.now();
      box.querySelector('button[data-du="aim"]').textContent = 'Throw';
      return;
    }
    cancelAnimationFrame(raf);
    move({ x: +aim.x.toFixed(3), y: +aim.now.toFixed(3) });
  }

  /* ---- one screen ---- */
  function paint() {
    if (!box) return;
    cancelAnimationFrame(raf);
    const d = at && found();
    if (at && !d) at = null;
    box.querySelector('.du-head b').textContent = at ? `${TITLES[game]} v ${d.with_name}` : TITLES[game];
    box.querySelector('.du-head button').textContent = at ? '‹ Back' : 'Done';
    box.querySelector('.du-body').innerHTML = !at
      ? lobby()
      : { penalty, plinko, darts }[game](d) +
        (d.solo && game !== 'darts' && d.status === 'settled'
          ? `<p class="du-big">${status(d)}</p><div class="du-acts"><button class="gbtn primary" data-du="solo">Play again · £1</button></div>`
          : '');
    if (at) sweep();
  }

  async function act(fn) {
    if (busy) return;
    busy = true;
    say('');
    box?.classList.add('busy');
    try {
      await fn();
    } catch (e) {
      busy = false;
      box?.classList.remove('busy');
      paint();
      return trouble(e);
    }
    busy = false;
    box?.classList.remove('busy');
  }

  // a move carries the count of moves made, so asking again after a lost reply never plays twice
  async function send(what) {
    const d = found(),
      args = { p_id: d.id, p_move: what, p_step: d.step };
    try {
      return await rpc('duel_play', args);
    } catch (e) {
      if (!(e instanceof TypeError)) throw e;
      await sleep(800);
      return rpc('duel_play', args);
    }
  }
  const move = what =>
    act(async () => {
      const d = found(),
        v = await send(what);
      if (game === 'plinko' && v.state.balls.length > (d.state?.balls?.length || 0))
        await fall(v.state.balls[v.state.balls.length - 1]);
      Object.assign(d, v);
      badges();
      paint();
      if (v.status === 'settled') money_();
    });

  function click(e) {
    const b = e.target.closest('[data-du]');
    if (!b || b.disabled || (b.tagName !== 'BUTTON' && b.tagName !== 'rect' && b.dataset.du !== 'aim')) return;
    const what = b.dataset.du,
      id = b.dataset.id;
    if (what === 'close') return at ? ((at = null), say(''), paint()) : close();
    if (busy) return;
    if (what === 'aim') return throwAim();
    if (what === 'kick') return kick(+id);
    if (what === 'watch') {
      const d = found();
      return replay(
        d.pen[id].filter(k => k.dive !== null),
        0,
      );
    }
    if (what === 'drop') return move({ x: aimX });
    if (what === 'play') {
      at = +id;
      say('');
      paint();
      return catchUp();
    }
    if (what === 'solo') return solo();
    if (what === 'new')
      return act(async () => {
        await rpc('duel_challenge', { p_user: id, p_game: game, p_key: crypto.randomUUID() });
        await load();
        paint();
        say('Challenge sent. It lapses in 24 hours.');
      });
    act(async () => {
      if (what === 'cancel') await rpc('duel_cancel', { p_id: +id });
      else await rpc('duel_respond', { p_id: +id, p_accept: what === 'accept' });
      await load();
      await money_();
      if (what === 'accept' && found_(+id)?.status === 'active') at = +id;
      paint();
    });
  }
  const found_ = id => list.find(d => d.id === id);

  // against the computer: the same key on a retry, and an unfinished game is handed back rather than staked again
  const solo = () =>
    act(async () => {
      const args = { p_game: game, p_stake: 100, p_key: crypto.randomUUID() };
      let id;
      try {
        id = await rpc('solo_start', args);
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        await sleep(800);
        id = await rpc('solo_start', args);
      }
      await load();
      at = id;
      paint();
      money_();
    });

  function close() {
    cancelAnimationFrame(raf);
    clearInterval(timer);
    box?.remove();
    box = null;
    at = null;
    busy = false;
  }

  function open(which) {
    if (box) return;
    game = which;
    at = null;
    box = document.createElement('div');
    box.className = 'ov du';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', TITLES[game]);
    box.innerHTML = `<div class="du-head"><button data-du="close">Done</button><b></b><span class="js-bal">${money(S.balance)}</span></div>
      <p class="du-say" role="status"></p><div class="du-body"></div>`;
    box.addEventListener('click', click);
    box.addEventListener('pointerdown', drag);
    box.addEventListener('pointermove', drag);
    box.addEventListener('input', e => {
      if (e.target.matches('.du-slide')) setAim(+e.target.value);
    });
    document.querySelector('#sheets').parentElement.appendChild(box);
    paint();
    load().then(paint).catch(trouble);
    // their moves arrive by asking; never redraw under a turn being taken
    timer = setInterval(() => {
      const d = at && found();
      if (busy || document.hidden || (d && d.status === 'active' && !d.done)) return;
      const before = JSON.stringify(list);
      load()
        .then(() => {
          if (!busy && JSON.stringify(list) !== before) {
            paint();
            money_();
            catchUp();
          }
        })
        .catch(() => {});
    }, 8000);
    box.querySelector('[data-du="close"]').focus({ preventScroll: true });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
  });

  const style = document.createElement('style');
  style.textContent = `
    .du-tiles{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    .du-tiles h3{grid-column:1/-1;margin:6px 2px -2px;font-size:.7647rem;color:var(--label2)}
    .mm .du-tiles button{position:relative;min-height:104px;padding:18px 4px 10px}
    .mm .du-tiles b{font-size:.7647rem}
    .du-tiles i{position:absolute;right:8px;top:8px;display:grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--accent);color:var(--on-accent);font-style:normal;font-weight:900;font-size:.6471rem}
    .du-tiles i[hidden]{display:none}
    .du{z-index:40;display:flex;flex-direction:column;background:var(--sys-bg,var(--bg));color:var(--label);padding-top:var(--safe-top);padding-bottom:var(--safe-bot)}
    .du.busy .du-body{opacity:.75}
    .du-head{display:grid;grid-template-columns:minmax(max-content,1fr) minmax(0,auto) minmax(max-content,1fr);gap:6px;align-items:center;padding:4px 16px}
    .du-head button{justify-self:start;white-space:nowrap;min-height:44px;min-width:44px;color:var(--brand-text);font-weight:700}
    .du-head b{min-width:0;text-align:center;font-size:.8235rem;line-height:1.25}
    .du-head span{justify-self:end;font-weight:900}
    .du-say{margin:0;padding:0 16px;min-height:1.4em;text-align:center;font-weight:700;font-size:.8235rem}
    .du-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 16px 20px;width:100%;max-width:440px;margin:0 auto}
    .du-body h3{margin:18px 0 10px;font-size:.6471rem;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--label2)}
    .du-rules{margin:0 2px;font-size:.7647rem;line-height:1.5;color:var(--label2)}
    .du-body ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px}
    .du-body ul li{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-height:56px;padding:8px 12px;border-radius:14px;background:rgba(var(--p),.06)}
    .du-body ul li div{flex:1;min-width:3.5em}
    .du-body ul li b{display:block;font-size:.8235rem}.du-body ul li small{font-size:.6471rem;color:var(--label2)}
    .du-body ul .gbtn{flex:none;width:auto;min-height:40px;padding:6px 12px;font-size:.7059rem}
    .du-btns{display:flex;gap:8px;margin-left:auto}
    .du-big{margin:8px 0 10px;text-align:center;font-weight:900;font-size:1.0588rem}
    .du-acts{display:flex;gap:8px;margin:14px 0}.du-acts .gbtn{flex:1}
    .du-line{display:flex;justify-content:space-between;margin:8px 4px 0;font-size:.8235rem}.du-line.center{justify-content:center;color:var(--label2);margin:0 0 6px}
    .du-pitch{display:block;width:100%;touch-action:manipulation}
    .du-netting line{stroke:#fff;stroke-opacity:.22;stroke-width:1}
    .du-keeper{transform-box:view-box;transform-origin:150px 108px}
    .du-shot{transform-box:view-box;transform-origin:150px 176px}
    .du-zone{fill:transparent;stroke:#fff;stroke-opacity:.45;stroke-dasharray:5 5;cursor:pointer}
    .du-zone:active{fill:rgba(255,255,255,.2)}
    .du-call{fill:#fff;font-size:26px;font-weight:900;text-anchor:middle;paint-order:stroke;stroke:#141b02;stroke-width:4px}
    .du-call.in{fill:#ffd60a}
    .du.busy .du-zone{display:none}
    .du-kicks{display:flex;align-items:center;gap:6px;margin:12px 0 0}.du-kicks span{flex:1;font-size:.7647rem;color:var(--label2)}
    .du-kicks i{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--cell);font-style:normal;font-weight:900;font-size:.7647rem}
    .du-kicks i.goal{background:var(--accent);color:#141b02}.du-kicks i.miss{background:#c8402f;color:#fff}.du-kicks i.placed{box-shadow:0 0 0 2px var(--brand-text)}
    .du-board{display:block;width:100%;max-height:52vh}
    .du-pegs circle{fill:var(--label2)}
    .du-slots rect{fill:var(--cell);stroke:var(--sep)}.du-slots text{fill:var(--label);font-size:7px;font-weight:900;text-anchor:middle}
    .du-ball{fill:var(--accent);stroke:#141b02;stroke-width:1}
    .du-board.aiming{touch-action:none;cursor:ew-resize}
    .du-walls line{stroke:var(--label2);stroke-width:1.500}
    .du-guide{stroke:var(--accent);stroke-width:1;stroke-dasharray:2 3}
    .du-slots g.hit rect{fill:var(--accent)}.du-slots g.hit text{fill:#141b02}
    .du-slide{display:block;width:100%;margin:10px 0 0;accent-color:var(--accent)}
    .du-board.dart{max-width:340px;margin:0 auto;touch-action:manipulation}
    .du-board.dart text{fill:var(--label);font-size:11px;font-weight:900;text-anchor:middle}
    .du-dart{fill:#ffd60a;stroke:#000;stroke-width:1.5}
    .du-sight{stroke:var(--accent);stroke-width:2;pointer-events:none}`;
  document.head.appendChild(style);
  return {
    open,
    solo: which => {
      open(which);
      solo();
    },
  };
}
