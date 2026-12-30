/* Safer play: daily stake limit, self-pause, what you are up or down, and a time reminder.
   The database enforces the limit and the pause; this only shows and sets them. */
import { pounds } from './rules.js';
import { API } from './api.js';
import { ACTIONS, addActions } from './hooks.js';
import { I } from './helpers.js';
import { ask, fault, toast } from './dialogs.js';
import { renderAll } from './pages.js';
import { ACCOUNT, formSec } from './sheets.js';

export function useSaferPlay(rpc) {
  let s = null;
  const net = p =>
    `<b class="${p > 0 ? 'good' : p < 0 ? 'bad' : ''}">${p > 0 ? '+' : p < 0 ? '-' : ''}${pounds(Math.abs(p))}</b>`;
  const day = iso =>
    new Date(iso).toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  const row = (label, value) => `<div class="rw"><div class="grow">${label}</div>${value}</div>`;

  function section() {
    if (!s) return '';
    const pause = s.paused_until
      ? row('Betting paused', `<span>until ${day(s.paused_until)}</span>`)
      : [1, 7, 30]
          .map(
            d =>
              `<button class="rw" data-act="safer.pause" data-v="${d}">Pause betting for ${d === 1 ? '24 hours' : d + ' days'}</button>`,
          )
          .join('');
    // daily stake limits are switched off for now (migration 0020), so no limit is offered
    return (
      formSec('Safer play', row('Staked today', `<b>${pounds(s.staked_today)}</b>`)) +
      formSec(
        'Up or down',
        row('Last 7 days', net(s.net_7d)) + row('Last 30 days', net(s.net_30d)) + row('All time', net(s.net_all)),
        'Money returned to you, less money staked. Stakes still open count as staked.',
      ) +
      formSec('Take a break', pause, 'A pause stops new stakes. It cannot be cancelled early.') +
      formSec(
        'About',
        `<a class="rw" href="terms.html"><span class="grow">Beta terms</span><span class="ter">${I.chevR}</span></a><a class="rw" href="privacy.html"><span class="grow">Privacy notice</span><span class="ter">${I.chevR}</span></a>`,
      )
    );
  }

  // no room left for the largest stake, £5
  const full = () => s.limit != null && s.staked_today + 500 > s.limit;
  const load = async () => {
    s = await rpc('safer_play');
  };
  const redraw = async () => {
    await load();
    renderAll();
  };
  const say = e => fault(API.why(e));

  ACCOUNT.push(section);

  async function offer() {
    await load();
    if (
      full() &&
      (await ask({
        title: 'Daily stake limit reached',
        text: `Your limit is ${pounds(s.limit)}. You can turn it off, and set one again on your account page.`,
        action: 'Turn off the limit',
        cancel: 'Keep the limit',
      }))
    ) {
      await rpc('lift_limit');
      await redraw();
      toast('Limit off. Try that again.');
    }
  }
  // Any request refused for the limit leads to the offer, whichever screen made it
  const send = window.fetch;
  window.fetch = async (...args) => {
    const res = await send(...args);
    if (!res.ok && String(args[0]).includes('/rpc/'))
      res
        .clone()
        .json()
        .then(j => {
          if (/daily stake limit/.test(j.message)) setTimeout(() => offer().catch(say), 100);
        })
        .catch(() => {});
    return res;
  };

  addActions('safer', {
    async lift() {
      if (await ask({ title: 'Turn off the daily stake limit?', action: 'Turn off' }))
        rpc('lift_limit').then(redraw).catch(say);
    },
    async pause(d) {
      const days = +d.v;
      if (
        await ask({
          title: `Pause betting for ${days === 1 ? '24 hours' : days + ' days'}?`,
          text: 'You cannot cancel it early.',
          action: 'Pause betting',
        })
      )
        rpc('pause_me', { p_days: days }).then(redraw).catch(say);
    },
  });
  const openAccount = ACTIONS.account;
  ACTIONS.account = () => {
    openAccount();
    redraw().catch(() => {});
  };
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-safer="limit"]');
    if (el && el.value)
      rpc('set_daily_limit', { p_pence: +el.value })
        .then(redraw)
        .catch(e => {
          say(e);
          redraw().catch(() => {});
        });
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
