/* The Bet slip page: the board, and the slip itself. */
import { money, STAKE, FLAT } from './rules.js';
import {
  S,
  accaOdds,
  accaStake,
  hasAcca,
  isPlaced,
  single,
  slipBarVisible,
  totalReturns,
  totalStake,
} from './state.js';
import { $, I, KICK, esc, frac, sportIcon } from './helpers.js';
import { faultHTML, slideHTML } from './dialogs.js';
import { morph } from './pager.js';
import { acctBtn, balance, dropdown } from './page-foryou.js';

/* ===== Bet slip: the sportsbook board ===== */
export function pageSlip() {
  const groups = S.board.filter(g => !S.filter || g.sport === S.filter);
  const sports = S.board.map(g => [g.sport, g.sport]);
  const oddsBtn = (fx, pick) => {
    const on = isPlaced(fx, pick.sel.name);
    return `<button class="odd squish" data-act="bet" data-fx="${fx}" data-sn="${esc(pick.sel.name)}" data-o="${pick.sel.odds}" aria-pressed="${on}" aria-label="Bet ${FLAT} on ${esc(pick.sel.name)} at ${frac(pick.sel.odds)}"><span>${esc(pick.label)}</span><b>${frac(pick.sel.odds)}</b></button>`;
  };
  const block = (fx, m) =>
    `<div class="mkt" data-key="${esc(m.name)}"><small>${esc(m.name)}</small><div class="odds ${m.picks.length <= 3 ? 'row' : 'grid'}">${m.picks.map(p => oddsBtn(fx, p)).join('')}</div></div>`;
  const card = e => {
    const fx = e.fixture,
      open = S.open.has(fx.id),
      extra = e.markets.length - 1;
    return `<article class="match mgcard" data-key="${fx.id}"><div class="mtop">${/today|tonight/i.test(fx.time) ? '<span class="live"><i></i>IN-PLAY</span>' : ''}<span>${esc(KICK.label(fx.time))}</span><em>${e.markets.length} market${e.markets.length === 1 ? '' : 's'}</em></div>
      <h3>${esc(fx.match)}</h3>${(open ? e.markets : e.markets.slice(0, 1)).map(m => block(fx.id, m)).join('')}
      ${extra ? `<button class="more" data-act="more" data-id="${fx.id}" aria-expanded="${open}">${open ? 'Fewer markets' : `+${extra} more markets`}${open ? I.chevU : I.chevD}</button>` : ''}</article>`;
  };
  return `<div class="sbh">${dropdown('filter', S.filter, S.filter || 'All sports', S.filter ? sportIcon(S.filter) : I.trophy, [['', 'All sports'], ...sports])}
      <span class="count">${groups.reduce((n, g) => n + g.count, 0)} events</span>${balance()}${acctBtn()}</div>
    <div class="vscroll board-list ${slipBarVisible() ? 'barred' : ''}">${groups
      .map(
        g => `<section data-key="${esc(g.sport)}"><div class="sph">${sportIcon(g.sport)}<h2>${esc(g.sport)}</h2><span>${g.count}</span></div>
      ${g.leagues.map(l => `<div class="league" data-key="${esc(l.league)}"><small>${esc(l.league)}</small>${l.events.map(card).join('')}</div>`).join('')}</section>`,
      )
      .join('')}</div>`;
}
const slipCap = chev =>
  `<b class="n">${S.bets.length}</b><span class="t">Bet slip</span><span class="s">${money(totalStake())} · Returns ${money(totalReturns())}</span>${chev}`;
export function renderSlipBar() {
  const el = $('#slipbar'),
    on = slipBarVisible();
  el.classList.toggle('on', on);
  el.inert = !on;
  morph(el, slipCap(I.chevU));
  el.setAttribute('aria-label', `Bet slip, ${S.bets.length} selections, returns ${money(totalReturns())}`);
}
/* 0 means that bet is left out, so its slider starts at 0 only where something else is being placed. */
const stakeSlider = (id, value, min, label) =>
  `<div class="stake"><input type="range" min="${min}" max="${STAKE}" step="0.05" value="${value}" data-id="${esc(id)}" aria-label="${esc(label)}" aria-valuetext="${value ? money(value) : 'Not placed'}" style="--v:${((value - min) / (1 - min)) * 100}%" ${S.simulating ? 'disabled' : ''}><output class="${value ? '' : 'none'}">${value ? money(value) : 'None'}</output></div>`;
function accaRow() {
  if (!hasAcca()) return '';
  const stake = accaStake();
  return `<div class="acca" data-key="acca"><div class="t"><div><b>${S.bets.length}-fold Accumulator</b><span>All ${S.bets.length} must win</span></div>
    <div class="r"><b class="o">${frac(accaOdds())}</b><span>${stake ? `Returns ${money(accaOdds() * stake)}` : 'Not placed'}</span></div></div>${S.settled ? '' : stakeSlider('acca', stake, 0, 'Accumulator stake')}</div>`;
}
function slipRow(b) {
  const right = b.outcome
    ? b.outcome.won
      ? `<div class="res good"><b>WON</b>${single(b) ? `<span>+${money(b.outcome.ret)}</span>` : ''}</div>`
      : `<div class="res"><b class="bad">LOST</b>${single(b) ? `<span class="sec">-${money(single(b))}</span>` : ''}</div>`
    : `<span class="od">${frac(b.odds)}</span><button class="x" data-act="rm" data-id="${esc(b.id)}" aria-label="Remove ${esc(b.selection)}" style="${S.simulating ? 'opacity:0;pointer-events:none' : ''}">${I.xfill}</button>`;
  const slider = b.outcome ? '' : stakeSlider(b.id, single(b), hasAcca() ? 0 : 0.05, `Single stake for ${b.selection}`);
  return `<div class="slip-row ${b.outcome ? (b.outcome.won ? 'won' : 'lost') : ''}" data-key="${esc(b.id)}"><div class="t"><div class="m"><b>${esc(b.selection)}</b><span>${esc(b.match)}</span></div>${right}</div>${slider}</div>`;
}
export function sheetSlip() {
  const empty = !S.bets.length;
  const list = empty
    ? `<div class="slip-empty">${I.docsrch}<b>Your slip is empty</b><p>Tap any price on the board to add it.</p></div>`
    : `<div class="slip-h"><small>${hasAcca() ? 'ACCUMULATOR' : 'SINGLE'}</small><button data-act="clear">Clear all</button></div>${accaRow()}
      ${hasAcca() ? '<div class="slip-h"><small>SINGLES · OPTIONAL</small></div>' : ''}${S.bets.map(slipRow).join('')}`;
  const label = S.simulating
    ? '<span class="spin"></span>Simulating…'
    : S.settled
      ? 'Bet again'
      : !empty && !totalStake()
        ? 'Choose a stake'
        : `Place bets · ${money(totalStake())}`;
  const foot = S.note
    ? `<div class="note ${S.note.net >= 0 ? 'good' : 'bad'}">${S.note.net >= 0 ? `You won ${money(S.note.returned)} · up ${money(S.note.net)}` : `Lost ${money(Math.abs(S.note.net))} · returned ${money(S.note.returned)}`}</div>`
    : `<div class="fine">Stakes snap to the 5p grid · ${FLAT} max. Bet responsibly. 18+.</div>`;
  return `<button class="slipcap" data-act="close" data-grab aria-label="Close bet slip">${slipCap(I.chevD)}</button>
    <div class="sheet-body slip-list" data-key="list">${list}</div>
    <div class="place" data-key="place"><div class="tot"><span>Total stake</span><b>${money(totalStake())}</b></div>
      ${faultHTML()}${
        S.simulating || S.settled || empty || !totalStake()
          ? `<button class="go squish" data-key="go" data-act="place" ${S.simulating || ((empty || !totalStake()) && !S.settled) ? 'disabled' : ''}>${label}</button>`
          : slideHTML('slip', `Slide to place · ${money(totalStake())}`)
      }${foot}</div>`;
}
