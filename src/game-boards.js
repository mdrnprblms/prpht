/* Beta only: a leaderboard for each game, from the Mini Games menu and from the game itself. The server says which games
   go by wins and which by the best score (game_board); this has the words for the scores. */
import { API } from './api.js';
import { GAMES, x2 } from './games.js';
import { HOOKS, addActions } from './hooks.js';
import { S } from './state.js';
import { I, esc } from './helpers.js';
import { avatar } from './page-foryou.js';
import { SHEETS, formSec, openSheet, renderSheet } from './sheets.js';

export function useGameBoards({ rpc, duels, quick }) {
  /* Every game the app has, by the server's name for it. */
  const titles = {
    coin: GAMES.coinFlip.title,
    crash: GAMES.multiplier.title,
    roulette: GAMES.roulette.title,
    blackjack: GAMES.blackjack.title,
    farkle: GAMES.farkle.title,
    liars: 'Liar’s Dice',
    omens: 'Omens',
    ...Object.fromEntries(Object.entries(quick.list).map(([id, g]) => [id, g.title])),
    ...duels.titles,
  };
  const named = id => ({ coinFlip: 'coin', multiplier: 'crash' })[id] || id;
  const many = (n, one) => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`;
  const WINS = ['Most wins', n => many(n, 'win')];
  const SCORES = {
    crash: ['Highest cash out', x2],
    farkle: ['Most points banked in one turn', n => n.toLocaleString('en-GB')],
    hilo: ['Longest streak', n => `${n} in a row`],
    mines: ['Most tiles cleared', n => many(n, 'tile')],
    plinko: ['Highest total from three balls', n => n.toLocaleString('en-GB')],
    react: ['Fastest average', n => `${Math.round(n)} ms`],
    darts: ['Fewest darts to finish', n => many(n, 'dart')],
  };

  const boards = {}; // by game: what the server last said
  let game = 'coin',
    trouble = '';

  const row = (r, words) =>
    `<div class="rw rank${r.mine ? ' mine' : ''}" data-key="${esc(r.username)}"><b class="rank-n">${r.place}</b>${avatar(r.mine ? 'You' : r.name, 32)}<span class="grow">${esc(r.mine ? 'You' : r.name)}<small>@${esc(r.username)}</small></span><b>${words(r.n)}</b></div>`;
  function list() {
    const board = boards[game];
    if (!board) return `<p class="centred sec p24-16" role="status">${trouble ? esc(trouble) : 'Loading…'}</p>`;
    const [title, words] = (board.by !== 'wins' && SCORES[game]) || WINS;
    return formSec(
      title,
      board.rows.map(r => row(r, words)).join('') || '<p class="centred sec p24-16">Nobody yet. Be the first.</p>',
    );
  }
  SHEETS.ranks = {
    title: 'Leaderboard',
    right: 'Done',
    label: 'Leaderboard',
    body: () =>
      `<div class="group"><label class="rw pick"><span>Game</span><span class="grow"></span><span class="val">${esc(titles[game])}</span>${I.updown}<select data-rank aria-label="Game">${Object.entries(
        titles,
      )
        .map(([id, title]) => `<option value="${id}" ${id === game ? 'selected' : ''}>${esc(title)}</option>`)
        .join('')}</select></label></div>${list()}`,
  };
  const paint = () => {
    if (S.sheet?.type === 'ranks') renderSheet();
  };
  /* Shows what was there last time until the new one arrives. */
  async function load(which) {
    game = which;
    trouble = '';
    try {
      boards[which] = await rpc('game_board', { p_game: which });
    } catch (e) {
      if (which === game) trouble = API.why(e);
    }
    paint();
  }
  addActions('ranks', {
    open(d) {
      const which = named(d.v);
      load(which in titles ? which : game);
      openSheet('ranks');
    },
  });
  document.addEventListener('change', e => {
    if (!e.target.matches?.('[data-rank]')) return;
    load(e.target.value);
    paint();
  });

  HOOKS.boardButton = id =>
    `<button class="rank-b" data-act="ranks.open" data-v="${id}" aria-label="Leaderboard">${I.trophy}</button>`;
  document
    .querySelector('.mm')
    .insertAdjacentHTML(
      'afterbegin',
      `<button class="rank-all" data-act="ranks.open" data-v="">${I.trophy}<b>Leaderboards</b></button>`,
    );
}
