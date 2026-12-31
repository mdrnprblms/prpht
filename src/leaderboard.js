/* Beta only: the testers' leaderboard, by balance. Opened from the top of the Friends page. */
import { money } from './rules.js';
import { API } from './api.js';
import { addActions } from './hooks.js';
import { S } from './state.js';
import { esc } from './helpers.js';
import { fault } from './dialogs.js';
import { avatar } from './page-foryou.js';
import { ACCOUNT, SHEETS, formSec, openSheet, renderSheet } from './sheets.js';

export function useLeaderboard(rpc) {
  let rows = null,
    shown = null; // whether you are on it; unknown until the server has said
  const load = async () => {
    ({ rows, shown } = await rpc('leaderboard'));
  };
  const redraw = () => {
    if (S.sheet?.type === 'board' || S.sheet?.type === 'account') renderSheet();
  };
  ACCOUNT.push(() =>
    shown === null
      ? ''
      : formSec(
          'Leaderboard',
          `<div class="rw"><div class="grow">Show me on the leaderboard<small>Your name, username, balance, wins and best scores, to every tester</small></div><button class="switch" role="switch" aria-checked="${shown}" data-act="board.show" aria-label="Show me on the leaderboard"></button></div>`,
        ),
  );
  load()
    .then(redraw)
    .catch(() => {}); // the switch appears once the leaderboard has been opened
  SHEETS.board = {
    title: 'Leaderboard',
    right: 'Done',
    label: 'Leaderboard',
    body: () => {
      if (!rows) return '<p class="centred sec p24-16">Loading…</p>';
      return formSec(
        'Beta testers',
        rows
          .map((r, i) => {
            // the same balance, the same place
            const place = rows.findIndex(x => x.balance === rows[i].balance) + 1;
            return `<div class="rw ranked${r.mine ? ' mine' : ''}"><b class="rankno">${place}</b>${avatar(r.name, 32)}<span class="grow">${esc(r.mine ? 'You' : r.name)}<small>@${esc(r.username)}</small></span><b>${money(r.balance / 100)}</b></div>`;
          })
          .join(''),
        'Ranked by current balance. Pretend money.',
      );
    },
  };
  addActions('board', {
    async open() {
      openSheet('board'); // with what was there last time, until the new one arrives
      try {
        await load();
        redraw();
      } catch (e) {
        fault(API.why(e));
      }
    },
    async show() {
      const want = !shown;
      try {
        await rpc('set_board_shown', { p_shown: want });
        await load();
        redraw();
      } catch (e) {
        fault(API.why(e));
      }
    },
  });
}
