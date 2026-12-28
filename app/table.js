/* Beta only: tap the roulette wheel on For You to open the whole table and spread 10p chips over it.
   The server spins and pays (play_roulette_table). Loaded after games.js. */
function useRouletteTable({ rpc }){
  const CHIP = 10, MOST = 100;                       // pence: one chip, and the most on one spin
  const RED = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  const colour = n => n === 0 ? 'green' : RED.includes(n) ? 'red' : 'black';
  const pounds = p => p < 100 ? p + 'p' : money(p / 100);
  const NAMES = { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even', half1: '1–18', half2: '19–36',
    dz1: '1st 12', dz2: '2nd 12', dz3: '3rd 12', col1: '2 to 1', col2: '2 to 1', col3: '2 to 1' };

  let chips = {}, placed = [], busy = false, rot = 0, ball = 0, box = null;
  const total = () => Object.values(chips).reduce((a, b) => a + b, 0);

  const spot = (id, label, cls = '', aria = label) =>
    `<button class="rt-spot ${cls}" data-spot="${id}" data-label="${aria}"><span>${label}</span><i hidden></i></button>`;
  const grid = () => `${spot('n0', '0', 'rt-green rt-zero')}
    ${Array.from({ length: 36 }, (_, i) => spot('n' + (i + 1), i + 1, 'rt-' + colour(i + 1), `${i + 1} ${colour(i + 1)}`)).join('')}
    ${[1, 2, 3].map(c => spot('col' + c, '2 to 1', '', 'Column ' + c)).join('')}
    ${[1, 2, 3].map(d => spot('dz' + d, NAMES['dz' + d])).join('')}
    ${['half1', 'even', 'red', 'black', 'odd', 'half2'].map(k => spot(k, NAMES[k], k === 'red' || k === 'black' ? 'rt-' + k : '')).join('')}`;

  function paint(){
    if (!box) return;
    for (const b of box.querySelectorAll('[data-spot]')){
      const on = chips[b.dataset.spot] || 0, chip = b.querySelector('i');
      chip.hidden = !on; chip.textContent = on ? (on < MOST ? on + 'p' : '£1') : '';
      b.setAttribute('aria-label', b.dataset.label + (on ? `, ${pounds(on)} on it` : ''));
      b.disabled = busy;
    }
    const sum = total();
    box.querySelector('.rt-total').textContent = sum ? `${pounds(sum)} on the table` : 'Tap a spot to put 10p on it';
    box.querySelector('[data-rt="undo"]').disabled = busy || !placed.length;
    box.querySelector('[data-rt="clear"]').disabled = busy || !sum;
    const spin = box.querySelector('[data-rt="spin"]');
    spin.disabled = busy || !sum || sum > Math.round(S.balance * 100);
    spin.textContent = busy ? 'No more bets…' : sum > Math.round(S.balance * 100) ? 'Not enough balance' : sum ? `Spin for ${pounds(sum)}` : 'Spin';
  }

  const say = text => { if (box) box.querySelector('.rt-say').textContent = text; };

  function put(id){
    if (total() >= MOST) return say(`${money(1)} is the most on one spin`);
    chips[id] = (chips[id] || 0) + CHIP; placed.push(id);
    box.querySelectorAll('.rt-won').forEach(b => b.classList.remove('rt-won'));
    say(''); paint();
  }

  async function spin(){
    if (busy || !total()) return;
    busy = true; say(''); box.querySelectorAll('.rt-won').forEach(b => b.classList.remove('rt-won')); paint();
    const bet = { ...chips }, key = crypto.randomUUID(), args = { p_chips: bet, p_key: key };
    let v;
    try {
      // a lost reply is asked for again with the same key, so it is only staked once
      try { v = await rpc('play_roulette_table', args); }
      catch (e){ if (!(e instanceof TypeError)) throw e; await sleep(800); v = await rpc('play_roulette_table', args); }
    } catch (e){
      busy = false; paint();
      return say(/insufficient/.test(e.message) ? 'Not enough balance' : e instanceof TypeError ? 'No connection. Try again.' : cap(e.message));
    }
    S.balance = (v.balance - v.payout) / 100; renderBalances(); paint();
    box.querySelector('.rt-scroll').scrollTo({ top: 0, behavior: 'smooth' });
    const wheel = rot + 3 * 360, want = wheel + WHEEL.indexOf(v.pocket) * 360 / 37, approach = ball - 6 * 360;
    let delta = (want - approach) % 360; if (delta > 0) delta -= 360;
    rot = wheel; ball = approach + delta;
    turn(); box.querySelector('.hub').innerHTML = '<span class="logo-mask"></span>';
    await sleep(3400);
    S.balance = v.balance / 100; renderBalances();
    const payout = v.payout / 100, staked = v.stake / 100;
    Bank.record('Roulette', `Table · landed ${v.pocket} ${pocketColour(v.pocket)}`, staked, payout, staked ? pence(payout / staked) : 0);
    busy = false;
    if (!box) return;
    box.querySelector('.hub').innerHTML = `<b class="ink-${colour(v.pocket)}">${v.pocket}</b><small>${colour(v.pocket).toUpperCase()}</small>`;
    box.querySelector(`[data-spot="n${v.pocket}"]`).classList.add('rt-won');
    say(`${v.pocket} ${cap(colour(v.pocket))}. ${payout ? `${money(payout)} back from ${money(staked)}.` : 'No win this time.'}`);
    paint();
  }

  function turn(){
    box.querySelector('.spinner').style.transform = `rotate(${rot}deg)`;
    box.querySelector('.ballring').style.transform = `rotate(${ball}deg)`;
  }

  function close(){ box?.remove(); box = null; }

  function open(){
    if (box) return;
    box = document.createElement('div');
    box.className = 'ov rt'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Roulette table');
    box.innerHTML = `<div class="rt-head"><button data-rt="close">Done</button><b>Roulette</b><span class="js-bal">${money(S.balance)}</span></div>
      <div class="rt-scroll">
        <div class="rt-wheel"><div class="wheel"><div class="spinner">${wheelSVG()}</div><div class="ballring"><span></span></div><div class="hub"><span class="logo-mask"></span></div></div></div>
        <p class="rt-say" role="status"></p>
        <div class="rt-grid">${grid()}</div>
        <p class="rt-note">10p a tap, up to £1 a spin, on one spot or split. A number pays 36×, a dozen or column 3×, the rest 2×, your chip included. Pretend money.</p>
      </div>
      <div class="rt-foot"><p class="rt-total"></p><div><button class="gbtn secondary" data-rt="undo">Undo</button><button class="gbtn secondary" data-rt="clear">Clear</button><button class="gbtn primary" data-rt="spin">Spin</button></div></div>`;
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.spot) return put(b.dataset.spot);
      if (b.dataset.rt === 'close') return close();
      if (b.dataset.rt === 'spin') return spin();
      if (b.dataset.rt === 'clear'){ chips = {}; placed = []; }
      if (b.dataset.rt === 'undo'){ const id = placed.pop(); if (id && !(chips[id] -= CHIP)) delete chips[id]; }
      say(''); paint();
    });
    document.querySelector('#sheets').parentElement.appendChild(box);
    turn(); paint();
    box.querySelector('[data-rt="close"]').focus({ preventScroll: true });
  }

  document.addEventListener('click', e => { if (e.target.closest?.('.wheel-stage .wheel')) open(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  const style = document.createElement('style');
  style.textContent = `
    .wheel-stage{position:relative}.wheel-stage .wheel{cursor:pointer}
    .wheel-stage:not(.sum)::after{content:'Tap wheel for full table';position:absolute;left:0;top:0;font-size:.6471rem;font-weight:700;color:var(--label2);pointer-events:none;max-width:62px;line-height:1.3}
    .rt{z-index:40;display:flex;flex-direction:column;background:var(--sys-bg,var(--bg));color:var(--label);padding-top:var(--safe-top);padding-bottom:var(--safe-bot)}
    .rt-head{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:4px 16px}
    .rt-head button{justify-self:start;min-height:44px;min-width:44px;color:var(--brand-text);font-weight:700}
    .rt-head span{justify-self:end;font-weight:900}
    .rt-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 14px 12px}
    .rt-wheel{display:flex;justify-content:center;height:190px;overflow:hidden}
    .rt-wheel .wheel{transform:scale(.8);transform-origin:top center;margin-top:3px}
    .rt-say{margin:0 0 8px;min-height:1.3em;text-align:center;font-weight:700}
    .rt-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:3px}
    .rt-spot{position:relative;display:grid;place-items:center;text-align:center;grid-column:span 2;min-height:46px;border-radius:8px;background:rgba(var(--p),.08);color:var(--label);font-weight:900}
    .rt-spot.rt-red{background:var(--rred);color:#fff}.rt-spot.rt-black{background:var(--rblack);color:#fff}.rt-spot.rt-green{background:var(--accent);color:#fff}
    .rt-zero{grid-column:1/-1}
    .rt-spot{align-content:center}.rt-spot i{margin-top:1px;padding:0 5px;line-height:17px;border-radius:10px;background:#fff;color:#111;border:2px solid var(--accent);font-style:normal;font-size:.6471rem}
    .rt-spot i[hidden]{display:none}
    .rt-spot.rt-won{outline:3px solid var(--accent);outline-offset:1px;box-shadow:0 0 14px var(--accent)}
    .rt-note{margin:10px 2px 0;font-size:.6471rem;color:var(--label2);text-align:center}
    .rt-foot{padding:8px 14px 10px;border-top:1px solid var(--sep)}
    .rt-total{margin:0 0 6px;text-align:center;font-size:.7647rem;color:var(--label2)}
    .rt-foot div{display:grid;grid-template-columns:1fr 1fr 2fr;gap:8px}`;
  document.head.appendChild(style);
}
