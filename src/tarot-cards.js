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
  'high-priestess': {
    name: 'The High Priestess',
    up: 'You already know the answer. Say nothing for a bit and see if anyone else does.',
    down: 'You’re talking over your own good sense. Turn the noise down and it’ll speak up.',
  },
  empress: {
    name: 'The Empress',
    up: 'Be good to yourself today: proper food, soft chair, something growing in a pot.',
    down: 'You’re looking after everybody but one. Put the kettle on for yourself.',
  },
  emperor: {
    name: 'The Emperor',
    up: 'Somebody needs to decide. It may as well be you. Be firm, and be finished by teatime.',
    down: 'Loosen the grip. It’ll get done without you standing over it.',
  },
  hierophant: {
    name: 'The Hierophant',
    up: 'Ask somebody who has done it before. There’s a reason the old way is the old way.',
    down: 'The rules you’re following may not be yours. Ask who made them, then ask why.',
  },
  lovers: {
    name: 'The Lovers',
    up: 'Something wants a proper yes from you. Pick it because you mean it, not because it’s there.',
    down: 'Two halves of you want different things. Hear them both out before you answer anyone.',
  },
  chariot: {
    name: 'The Chariot',
    up: 'Pick a direction and hold the reins. Nobody gets there by admiring the horses.',
    down: 'Lots of speed and no steering. Stop, look at the map, set off again.',
  },
  strength: {
    name: 'Strength',
    up: 'Gentle wins today. You can close a lion’s mouth without raising your voice.',
    down: 'Running low? That’s allowed. Even the lion has a lie down.',
  },
  hermit: {
    name: 'The Hermit',
    up: 'Take yourself off for an hour. The light you’re after is the one you’re carrying.',
    down: 'That’s long enough up the mountain. Ring somebody.',
  },
  wheel: {
    name: 'Wheel of Fortune',
    up: 'Things are turning. You didn’t cause it and you can’t steer it, so enjoy the view.',
    down: 'A slow, stuck sort of day. It isn’t personal and it isn’t permanent.',
  },
  justice: {
    name: 'Justice',
    up: 'Say what’s true and do what’s fair. It’ll be quicker than the other way.',
    down: 'Something isn’t sitting right. If you owe an apology, today is a good day for it.',
  },
  'hanged-man': {
    name: 'The Hanged Man',
    up: 'Nothing is moving, and that’s the point. Look at it upside down while you wait.',
    down: 'You’ve hung about long enough. Get down, shake your legs out and get on.',
  },
  death: {
    name: 'Death',
    up: 'Not that sort of death. Something has run its course, so let it go and make some room.',
    down: 'You’re keeping something going out of habit. You’re allowed to let it finish.',
  },
  temperance: {
    name: 'Temperance',
    up: 'A bit of this, a bit of that, nothing to the brim. Today goes best at half speed.',
    down: 'Something is getting more of you than it should. Pour a little back.',
  },
  devil: {
    name: 'The Devil',
    up: 'You know exactly which habit this is about. Look again: the chain is loose.',
    down: 'You’ve slipped the chain. Don’t go back for your coat.',
  },
  tower: {
    name: 'The Tower',
    up: 'A plan falls over. Better now than later, and the view is clearer without it.',
    down: 'You can hear it creaking. Fix the small thing today, before it’s the big thing.',
  },
  star: {
    name: 'The Star',
    up: 'After all that, a quiet bit. Drink some water, look up, and let yourself be hopeful.',
    down: 'Hope is only behind a cloud. Do one small kind thing and check again.',
  },
  moon: {
    name: 'The Moon',
    up: 'Not everything is what it looks like in this light. Sleep on it, then look again.',
    down: 'The fog is lifting. What was bothering you is smaller than the shadow it threw.',
  },
  sun: {
    name: 'The Sun',
    up: 'A good one. Get outside, be pleased with yourself, and share it round.',
    down: 'Still sunny, just behind the curtains. Open them.',
  },
  judgement: {
    name: 'Judgement',
    up: 'That’s your wake-up call. Answer it as who you are now, not who you were.',
    down: 'You’ve told yourself off enough. Case closed, up you get.',
  },
  world: {
    name: 'The World',
    up: 'Something comes full circle. Stop and enjoy the finish before you start the next thing.',
    down: 'Nearly done isn’t done. Tie off the last loose end and then celebrate.',
  },
};

/** What is kept on the device: today's card, whether it has been turned over, those not dealt yet, and how big
    the deck was.
    @typedef {{ day: string, card: string, down: boolean, turned: boolean, left: string[], of: number }} Day */

/** Today's card. It stays the same all day, and every card comes up once before any comes up again.
    @param {Partial<Day> | null} kept @param {string} day @returns {Day} */
export function dealDay(kept, day, rng = Math.random) {
  const ids = Object.keys(TAROT);
  if (kept?.day === day && ids.includes(kept.card)) return /** @type {Day} */ (kept);
  // new cards were added since this phone last shuffled: start again with all of them
  const grown = !!kept && kept.of !== ids.length;
  let left =
    Array.isArray(kept?.left) && !grown
      ? kept.left.filter(id => ids.includes(id))
      : ids.filter(id => id !== kept?.card);
  if (!left.length) left = ids.filter(id => id !== kept.card);
  const card = left[Math.floor(rng() * left.length)];
  return { day, card, down: rng() < 0.3, turned: false, left: left.filter(id => id !== card), of: ids.length };
}
