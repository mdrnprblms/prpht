/* The tarot cards there are pictures of, what each says either way up, and the dealing of one a day. No screen.
   A new card needs its picture in app/cards/ and a line here. They are about somebody's day and never about betting, so
   none of them can be taken for a tip. */

/** @typedef {{ name: string, up: string, down: string }} Tarot */
/** @type {Record<string, Tarot>} */
export const TAROT = {
  fool: {
    name: 'The Fool',
    up: 'A fresh start, and you’ll look a bit daft making it. Go anyway. Just listen to the dog about the cliff.',
    down: 'You’ve packed the bag and not left the house. Or you’ve left without the bag. Either way, slow down and check.',
  },
  magician: {
    name: 'The Magician',
    up: 'Everything you need is already on the table. Stop looking for one more thing and start.',
    down: 'Somebody is all patter today. Watch their hands. If it’s you, give it a rest.',
  },
  hierophant: {
    name: 'The Hierophant',
    up: 'Ask somebody who has done it before. There’s a reason the old way is the old way.',
    down: 'The rules you’re following may not be yours. Ask who made them, then ask why.',
  },
  wheel: {
    name: 'Wheel of Fortune',
    up: 'Things are turning. You didn’t cause it and you can’t steer it, so enjoy the view.',
    down: 'A slow, stuck sort of day. It isn’t personal and it isn’t permanent.',
  },
  temperance: {
    name: 'Temperance',
    up: 'A bit of this, a bit of that, nothing to the brim. Today goes best at half speed.',
    down: 'Something is getting more of you than it should. Pour a little back.',
  },
  tower: {
    name: 'The Tower',
    up: 'A plan falls over. Better now than later, and the view is clearer without it.',
    down: 'You can hear it creaking. Fix the small thing today, before it’s the big thing.',
  },
  moon: {
    name: 'The Moon',
    up: 'Not everything is what it looks like in this light. Sleep on it, then look again.',
    down: 'The fog is lifting. What was bothering you is smaller than the shadow it threw.',
  },
};

/** What is kept on the device: today's card, whether it has been turned over, and those not dealt yet.
    @typedef {{ day: string, card: string, down: boolean, turned: boolean, left: string[] }} Day */

/** Today's card. It stays the same all day, and every card comes up once before any comes up again.
    @param {Partial<Day> | null} kept @param {string} day @returns {Day} */
export function dealDay(kept, day, rng = Math.random) {
  const ids = Object.keys(TAROT);
  if (kept?.day === day && ids.includes(kept.card)) return /** @type {Day} */ (kept);
  let left = Array.isArray(kept?.left) ? kept.left.filter(id => ids.includes(id)) : ids;
  if (!left.length) left = ids.filter(id => id !== kept.card);
  const card = left[Math.floor(rng() * left.length)];
  return { day, card, down: rng() < 0.3, turned: false, left: left.filter(id => id !== card) };
}
