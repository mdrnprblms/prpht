/* Faces, balances and other shared pieces, then the For You page. */
import { BRAND } from './brand.js';
import { money } from './rules.js';
import { HOOKS } from './hooks.js';
import { S } from './state.js';
import { $, I, MINI, PHOTOS, esc, sportIcon } from './helpers.js';
import { Pager, morph } from './pager.js';
import { Crash, GAMES, GI } from './games.js';

/* ===== Shared view helpers ===== */
export const FRAMES = new Set(); // lower-cased names wearing the founding tester frame
export const avatar = (who, size) => {
  const k = who.toLowerCase(),
    p = PHOTOS[k],
    framed = FRAMES.has(k);
  const inner = framed ? size - 2 * Math.max(2, Math.round(size / 18)) : size;
  const face = p
    ? `<img class="av" src="${p.includes(':') ? esc(p) : `../dp-${p}.jpg`}" width="${inner}" height="${inner}" alt="">`
    : initial(k === 'you' ? S.me : who, inner);
  if (!framed) return face;
  return `<span class="framed" style="width:${size}px;height:${size}px" title="Founding tester">${face}${size >= 54 ? '<i aria-hidden="true">£</i>' : ''}</span>`;
};
export const initial = (name, size) =>
  `<span class="av ini" style="width:${size}px;height:${size}px;font-size:${Math.max(11, size * 0.42)}px" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>`;
export const balance = () =>
  `<div class="bal" aria-label="Balance"><small>BALANCE</small><span class="js-bal">${money(S.balance)}</span></div>`;
export const acctBtn = () =>
  `<button class="acct" data-act="account" aria-label="Account">${S.pictureButton ? avatar('You', 30) : I.person}</button>`;
export const dropdown = (
  name,
  value,
  label,
  icon,
  options,
) => `<label class="dd"><span class="dd-pill">${icon}<b>${esc(label)}</b>${I.chevD}</span>
  <select data-sel="${name}" aria-label="${name === 'sport' ? 'Category' : 'Sport filter'}">${options.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

/* ===== For You ===== */
/** @type {[string, number][]} */
export const PLACEMENTS = [
  ['coinFlip', 2],
  ['roulette', 4],
  ['multiplier', 5],
  ['farkle', 7],
  ['blackjack', 8],
];
export const returnFigure = n => (Math.round(n * 100) % 100 === 0 ? `£${Math.round(n)}` : money(n));
HOOKS.gameCard = function gameCard(game) {
  const g = GAMES[game];
  return `<article class="card game">
    <div class="meta"><span class="c-brand b-soft badge">${GI[game]}Mini Game</span>
      ${g.friend ? `<button class="friend" data-act="friendgame" data-v="${game}">${GI.friends}Play a friend</button>` : '<span class="mk">Instant</span>'}${HOOKS.boardButton(game)}</div>
    <h2 class="gtitle">${g.title}</h2><p class="pitch">${g.pitch}</p>
    <div class="gbody" data-game="${game}" data-own></div></article>`;
};
export let feedPager,
  feedList = [];
export function useFeed() {
  feedPager = new Pager($('#feed'), { wraps: true, onIndex: () => onFeedIndex() });
}
HOOKS.renderForYou = function renderForYou() {
  const icon = sportIcon(S.sport);
  morph(
    $('#fy-head'),
    `${dropdown(
      'sport',
      S.sport,
      S.sport,
      icon,
      [...S.sports, MINI].map(s => [s, s]),
    )}
    <img class="logo" src="../logo.svg" alt="${BRAND.name}">
    <div class="right">${balance()}${acctBtn()}</div>`,
  );
  feedList = HOOKS.feedSlots();
  $('#feed-empty').hidden = feedList.length > 0;
  feedPager.set(
    `${S.sport}:${S.feedVersion}`,
    feedList.map(s => (s.fx ? HOOKS.fixtureCard(s.fx) : s.acca ? HOOKS.accaCard(s.acca) : HOOKS.gameCard(s.game))),
  );
};
export const currentSlot = () => feedList[feedPager.at(feedPager.index)];
export const gameOnScreen = game => S.page === 0 && currentSlot()?.game === game;
function onFeedIndex() {
  if (currentSlot()?.game !== 'multiplier') Crash.suspend();
}
