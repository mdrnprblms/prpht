/* Demo only: a bet slip that settles itself, and the account page. */
import { skinSection } from './skins.js';
import { BRAND } from './brand.js';
import { money } from './rules.js';
import { HOOKS } from './hooks.js';
import { S, accaOdds, accaStake, single, totalStake } from './state.js';
import { I, esc, frac } from './helpers.js';
import { toast } from './dialogs.js';
import { clearSlip } from './actions.js';
import { renderAll } from './pages.js';
import { formSec } from './sheets.js';
import { H2H, cap } from './games.js';
import { D, seedSweeps, sweepPot } from './demo-groups.js';
import { disc } from './demo-friends.js';
import { rebuildFeed, winChance } from './demo-feed.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

HOOKS.runSimulation = async function () {
  if (S.simulating) return;
  if (S.settled) return clearSlip();
  if (!S.bets.length) return toast('Add a bet first');
  const legs = S.bets.map(b => ({ ...b, stake: single(b) })),
    acca = accaStake(),
    stake = totalStake(),
    accaAt = accaOdds();
  if (!stake) return toast('Choose a stake first');
  if (stake > S.balance + 1e-9) return toast(`Not enough balance for ${money(stake)}`);
  S.simulating = true;
  S.note = null;
  S.bets.forEach(b => (b.outcome = null));
  S.balance -= stake;
  let returned = 0;
  const outcomes = [];
  renderAll();
  for (const leg of legs) {
    await wait(1100);
    const won = Math.random() < winChance(leg.odds),
      ret = won ? leg.odds * leg.stake : 0;
    outcomes.push(won);
    returned += ret;
    if (won) S.balance += ret;
    const b = S.bets.find(x => x.id === leg.id);
    if (b) b.outcome = won ? { won: true, ret } : { won: false };
    if (leg.stake)
      S.history.unshift({
        label: leg.selection,
        match: leg.match,
        odds: leg.odds,
        stake: leg.stake,
        won,
        returns: ret,
        type: 'Single',
      });
    renderAll();
  }
  if (acca) {
    await wait(1100);
    const w = outcomes.every(Boolean),
      ret = w ? accaAt * acca : 0;
    returned += ret;
    if (w) S.balance += ret;
    S.history.unshift({
      label: `${legs.length}-fold Accumulator`,
      match: legs.map(l => l.selection).join(' / '),
      odds: accaAt,
      stake: acca,
      won: w,
      returns: ret,
      type: 'Acca',
    });
  }
  const net = returned - stake;
  S.simulating = false;
  S.settled = true;
  S.note = { net, returned };
  toast(net >= 0 ? `Up ${money(net)}!` : `Down ${money(Math.abs(net))}`);
  renderAll();
};

const pl = () => S.history.reduce((a, h) => a + (h.returns - h.stake), 0);

export function resetDemo() {
  S.balance = 10;
  S.history = [];
  S.bets = [];
  S.accaStake = null;
  S.settled = false;
  S.note = null;
  S.parties = {};
  S.liked = new Set();
  S.expanded = null;
  S.sweeps = seedSweeps();
  S.convos = JSON.parse(JSON.stringify(D.conversations));
  H2H.matches = [];
  rebuildFeed();
  renderAll();
}

export function sheetAccount() {
  const hist = S.history
    .slice(0, 30)
    .map(
      h => `<div class="rw hist"><div class="grow"><b>${esc(h.label)}</b><span class="cut block">${esc(h.type)} · ${esc(h.match)}</span></div>
    <div class="r"><b class="${h.won ? 'good' : 'bad'}">${h.won ? '+' + money(h.returns) : '-' + money(h.stake)}</b><span>${frac(h.odds)}</span></div></div>`,
    )
    .join('');
  const sw = S.sweeps
    .map(s => {
      const me = s.entrants.find(e => e.who === 'You');
      return `<button class="rw" data-act="sweep" data-id="${s.id}"><div class="grow"><div class="ends"><b class="cut t14">${esc(s.name)}</b><b class="t13 c-brand">${money(sweepPot(s))}</b></div>
    <small>${esc(s.event)} · hosted by ${esc(s.host)} · ${s.entrants.length} entrants</small>${me ? `<small class="youre-in good">${I.seal}You're in${me.pick ? ' — ' + esc(me.pick) : ''}</small>` : ''}</div><span class="ter chev2">${I.chevR}</span></button>`;
    })
    .join('');
  const prof = pl(),
    won = S.history.filter(h => h.won).length;
  const seg = ['system', 'light', 'dark']
    .map(v => `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-v="${v}">${cap(v)}</button>`)
    .join('');
  return `<div class="mt16 group"><div class="p14-16 rw">${disc('LP', BRAND.accent, 54)}<div><b class="t17">Luke P</b><small>@mdrnprblms · Member since Jul 2026</small></div></div></div>
    ${formSec('Balance', `<div class="block rw"><div class="big js-bal">${money(S.balance)}</div><div class="t12 bold mt4 ${prof >= 0 ? 'good' : 'bad'}">Profit / loss: ${money(prof)}</div></div>`, 'Demo only. £ here is pretend money: nothing can be paid in or taken out.')}
    ${formSec('Stats', `<div class="rw stats"><div><b>${S.history.length}</b><span>Placed</span></div><div><b>${won}</b><span>Won</span></div><div><b>${S.history.length ? Math.round((won / S.history.length) * 100) + '%' : '–'}</b><span>Win rate</span></div></div>`)}
    ${formSec('Appearance', `<div class="rw"><div class="seg" role="radiogroup" aria-label="Theme">${seg}</div></div>`)}
    ${skinSection()}
    ${formSec('Group bets', sw)}
    ${formSec('Bet history', (S.history.length ? '' : `<div class="t13 rw ter">No bets yet</div>`) + hist + `<button class="t17 rw destr" data-act="reset">Reset demo</button>`)}`;
}
