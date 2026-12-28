/* Safer play: daily stake limit, self-pause, what you are up or down, and a time reminder.
   The database enforces the limit and the pause; this only shows and sets them. */
function useSaferPlay(rpc){
  let s = null;
  const pounds = p => money(Math.abs(p) / 100);
  const net = p => `<b class="${p > 0 ? 'good' : p < 0 ? 'bad' : ''}">${p > 0 ? '+' : p < 0 ? '-' : ''}${pounds(p)}</b>`;
  const day = iso => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const row = (label, value) => `<div class="rw"><div class="grow">${label}</div>${value}</div>`;

  function section(){
    if (!s) return '';
    const options = [0, 500, 1000, 2000, 5000, 10000];
    if (s.limit != null && !options.includes(s.limit)) options.push(s.limit);
    const off = s.limit == null;
    const select = `<select data-safer="limit" aria-label="Daily stake limit">${options.sort((a, b) => a - b)
      .map(v => `<option value="${v}" ${v === s.limit ? 'selected' : ''}>${pounds(v)}</option>`).join('')}${off ? '<option value="" selected>Off</option>' : ''}</select>`;
    const lift = full() ? '<button class="rw" data-lift>Turn off the limit</button>' : '';
    const waiting = s.pending_from ? ` Rises to ${pounds(s.pending_limit)} on ${day(s.pending_from)}.` : '';
    const pause = s.paused_until
      ? row('Betting paused', `<span>until ${day(s.paused_until)}</span>`)
      : [1, 7, 30].map(d => `<button class="rw" data-pause="${d}">Pause betting for ${d === 1 ? '24 hours' : d + ' days'}</button>`).join('');
    return formSec('Safer play', row('Daily stake limit', select) + row('Staked today', `<b>${pounds(s.staked_today)}</b>`) + lift,
        (off ? 'The limit is off. Choosing one applies at once.' : 'Lowering the limit works at once. Raising it takes 24 hours. Once you reach it, you can turn it off.') + waiting)
      + formSec('Up or down', row('Last 7 days', net(s.net_7d)) + row('Last 30 days', net(s.net_30d)) + row('All time', net(s.net_all)),
        'Money returned to you, less money staked. Stakes still open count as staked.')
      + formSec('Take a break', pause, 'A pause stops new stakes. It cannot be cancelled early.')
      + formSec('About', '<a class="rw" href="terms.html">Beta terms</a><a class="rw" href="privacy.html">Privacy notice</a>');
  }

  // no room left for the largest stake, £5
  const full = () => s.limit != null && s.staked_today + 500 > s.limit;
  const load = async () => { s = await rpc('safer_play'); };
  const redraw = async () => { await load(); renderAll(); };
  const say = e => toast(e.message.charAt(0).toUpperCase() + e.message.slice(1));

  const body = SHEETS.account.body;
  SHEETS.account.body = (...args) => body(...args) + section();

  async function offer(){
    await load();
    if (full() && confirm(`You have reached your daily stake limit of ${pounds(s.limit)}. Turn the limit off? You can set one again on your account page.`)){
      await rpc('lift_limit'); await redraw(); toast('Limit off. Try that again.');
    }
  }
  // Any request refused for the limit leads to the offer, whichever screen made it
  const send = window.fetch;
  window.fetch = async (...args) => {
    const res = await send(...args);
    if (!res.ok && String(args[0]).includes('/rpc/'))
      res.clone().json().then(j => { if (/daily stake limit/.test(j.message)) setTimeout(() => offer().catch(say), 100); }).catch(() => {});
    return res;
  };

  document.addEventListener('click', e => {
    if (e.target.closest('[data-lift]') && confirm('Turn off the daily stake limit?')) rpc('lift_limit').then(redraw).catch(say);
    if (e.target.closest('[data-act="account"]')) redraw().catch(() => {});
    const b = e.target.closest('[data-pause]');
    if (!b) return;
    const days = +b.dataset.pause;
    if (!confirm(`Pause betting for ${days === 1 ? '24 hours' : days + ' days'}? You cannot cancel it early.`)) return;
    rpc('pause_me', { p_days: days }).then(redraw).catch(say);
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-safer="limit"]');
    if (el && el.value) rpc('set_daily_limit', { p_pence: +el.value }).then(redraw).catch(e => { say(e); redraw().catch(() => {}); });
  });

  // A reminder for every half hour the app is on screen
  let seconds = 0;
  setInterval(() => {
    if (document.hidden) return;
    seconds += 30;
    if (seconds % 1800 === 0) toast(`You have been on prpht for ${seconds / 60} minutes`);
  }, 30000);

  return load();
}
