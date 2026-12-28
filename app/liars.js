/* Beta only: Liar's Dice, head to head. The server throws the dice and only sends your own
   until a call. Loaded after server-social.js, which runs the challenge, stakes and match screen. */
function useLiarsDice({ rpc }) {
  GI.liars =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="8" width="13" height="13" rx="3"/><path d="M8.5 8V6a3 3 0 0 1 3-3H18a3 3 0 0 1 3 3v6.500a3 3 0 0 1-3 3h-2" stroke-linejoin="round"/><circle cx="7" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="17" r=".9" fill="currentColor"/></svg>';
  // head to head only, so it stays out of the lists of instant games
  Object.defineProperty(GAMES, 'liars', { value: { title: 'Liar’s Dice', friend: true }, enumerable: false });

  let sel = {},
    busy = false,
    note = '';
  const many = (q, f) => `${q} × ${f}${q === 1 ? '' : 's'}`;
  const above = (q, f, bid) => !bid || q > bid.q || (q === bid.q && f > bid.f);
  const die = (n, cls = '', label = '') => `<span class="die ${cls}" ${label}>${dieSVG(n)}</span>`;
  const row = (dice, face) =>
    `<div class="dice ld-row" role="img" aria-label="${dice.length ? dice.join(', ') : 'no dice'}">${dice
      .map(n => die(n, face && n !== face && n !== 1 ? 'dimmed' : ''))
      .join('')}</div>`;
  const hidden = n =>
    `<div class="dice ld-row" role="img" aria-label="${n} hidden dice">${'<span class="die ld-hid">?</span>'.repeat(n)}</div>`;

  /* The smallest raise is offered until the player picks something else. */
  function choice(m, most) {
    if (sel.id !== m.id || sel.step !== m.step) {
      const b = m.bid;
      sel = {
        id: m.id,
        step: m.step,
        ...(!b ? { q: 2, f: 2 } : b.f < 6 ? { q: b.q, f: b.f + 1 } : { q: Math.min(b.q + 1, most), f: 2 }),
      };
    }
    return sel;
  }

  function view() {
    const m = H2H.open;
    if (!m || m.game !== 'liars' || !m.dice) return '';
    const who = esc(m.with_name),
      l = m.last,
      live = m.status === 'active';
    const reveal = !l
      ? ''
      : `<div class="ld-last"><p>${l.i_called ? 'You' : who} called liar on ${many(l.q, l.f)}. There ${l.count === 1 ? 'was' : 'were'} ${l.count}, so ${l.i_lost ? 'you' : who} lost${m.target ? ' a die' : ''}.</p>
      <small>You</small>${row(l.mine, l.f)}<small>${who}</small>${row(l.theirs, l.f)}</div>`;
    if (!live) return reveal;
    const most = m.dice.length + m.their_total,
      b = m.bid;
    const bid = `<p class="ld-bid">${b ? `${b.mine ? 'You' : who} bid <b>${many(b.q, b.f)}</b>` : m.my_turn ? 'Your bid opens the round' : `Waiting for ${who} to open`}</p>`;
    let controls = '';
    if (m.my_turn) {
      const s = choice(m, most),
        ok = above(s.q, s.f, b);
      controls = `<div class="ld-q"><button data-liar="less" aria-label="Fewer" ${s.q <= Math.max(1, b?.q ?? 1) ? 'disabled' : ''}>−</button><b>${s.q} dice</b><button data-liar="more" aria-label="More" ${s.q >= most ? 'disabled' : ''}>+</button></div>
        <div class="dice">${[2, 3, 4, 5, 6].map(n => `<button class="die" data-liar="face" data-n="${n}" aria-label="${n}s" aria-pressed="${s.f === n}">${dieSVG(n)}</button>`).join('')}</div>
        <div class="ld-go"><button class="gb ld-main" data-liar="bid" ${ok && !busy ? '' : 'disabled'}>Bid ${many(s.q, s.f)}</button>
          ${b ? `<button class="gb ld-call" data-liar="call" ${busy ? 'disabled' : ''}>Liar!</button>` : ''}</div>`;
    }
    return `${b ? '' : reveal}<small class="ld-k">${who}</small>${hidden(m.their_total)}${bid}
      <small class="ld-k">Your dice</small>${row(m.dice)}${controls}
      ${note ? `<p class="fault" role="alert">${esc(note)}</p>` : ''}
      <p class="ld-rule">Bids count every die on the table, yours and theirs. Ones are wild.</p>`;
  }
  GAME_VIEWS['h2h-liars'] = view;

  async function play(q, f) {
    const m = H2H.open;
    if (!m || busy) return;
    busy = true;
    note = '';
    gamesChanged();
    try {
      H2H.put(await rpc('liar_play', { p_id: m.id, p_q: q, p_f: f, p_step: m.step }));
    } catch (e) {
      note = e instanceof TypeError ? 'No connection. Try again.' : cap(e.message);
    }
    busy = false;
    gamesChanged();
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-liar]'),
      m = H2H.open;
    if (!t || t.disabled || !m) return;
    const act = t.dataset.liar;
    if (act === 'call') return play(null, null);
    if (act === 'bid') return play(sel.q, sel.f);
    if (act === 'face') sel.f = +t.dataset.n;
    else sel.q += act === 'more' ? 1 : -1;
    gamesChanged();
  });

  const style = document.createElement('style');
  style.textContent = `
    [data-game="h2h-liars"]{text-align:center}
    .ld-row{flex-wrap:wrap}.ld-hid{display:grid;place-items:center;font-weight:900;color:var(--label2)}
    .ld-k,.ld-last small{color:var(--label2);font-size:.6471rem;font-weight:700}
    .ld-bid{font-size:1rem}.ld-bid b{font-size:1.2941rem;color:var(--brand-text)}
    .ld-q{display:flex;justify-content:center;align-items:center;gap:14px}.ld-q b{min-width:76px}
    .ld-q button{width:44px;height:44px;border-radius:22px;background:var(--cell);font-size:1.2rem;font-weight:700}
    .ld-q button:disabled,.ld-go button:disabled{opacity:.4}
    .ld-go{display:flex;justify-content:center;gap:10px}.ld-go button{min-height:44px;padding:0 22px}
    .ld-go .ld-main{background:var(--accent);color:#fff}.ld-go .ld-call{background:#c8402f;color:#fff}
    .ld-last{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:14px;background:var(--cell);font-size:.7647rem}
    .ld-rule{color:var(--label2);font-size:.6471rem}
    .gpick{flex-wrap:wrap}.gpick button{min-width:30%}`;
  document.head.appendChild(style);
}
