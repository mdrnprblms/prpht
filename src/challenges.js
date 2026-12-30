/* Beta only: what every game between two people has in common, whichever screen plays it: whose move it is, how long is
   left, and the words for where it stands. `g` is a game as the server describes it. */
import { BRAND } from './brand.js';
import { pounds } from './rules.js';

export const Challenge = {
  open: g => g.status === 'invited' || g.status === 'active',
  /* Duels say `done` when you have finished your part; the rest say whose turn it is. */
  myTurn: g => g.status === 'active' && (g.my_turn ?? !g.done),
  waitingOnMe: g => (g.status === 'invited' && !g.challenger) || Challenge.myTurn(g),
  timeLeft(g) {
    const hours = (+new Date(g.deadline) - Date.now()) / 36e5;
    return hours >= 1 ? `${Math.floor(hours)}h left` : `${Math.max(1, Math.ceil(hours * 60))}m left`;
  },
  /* Plain text with a person's name in it: pass it through esc(). */
  status(g) {
    const them = g.with_name;
    if (g.status === 'invited') return g.challenger ? `Waiting for ${them} to accept` : `${them} has challenged you`;
    if (g.status === 'active') return Challenge.myTurn(g) ? 'Your turn' : `Waiting for ${them}`;
    if (g.status === 'settled')
      return g.result === 'won'
        ? `You won ${pounds((g.stake ?? BRAND.stake) * 2)}`
        : g.result === 'lost'
          ? `${them} won`
          : 'A tie. Stakes returned';
    return { declined: 'Declined', cancelled: 'Called off', expired: 'Time ran out. No one lost anything' }[g.status];
  },
};
