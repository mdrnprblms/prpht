/* The + in the bottom menu: a page of the things that can be made. Each choice opens the form it already has elsewhere. */
import { FLAT } from './rules.js';
import { ACTIONS, HOOKS } from './hooks.js';
import { S } from './state.js';
import { I, svg } from './helpers.js';
import { GI } from './games.js';
import { SHEETS, closeSheet, openSheet, renderSheet } from './sheets.js';

export function useCreate() {
  const bet = custom => {
    openSheet('newbet');
    S.newBet.custom = custom;
    renderSheet();
  };
  /* For what opens over the page rather than as another sheet: this one goes first. */
  const instead = open => {
    closeSheet();
    open();
  };
  /* In the order shown. `on` leaves out what this version of the app does not have. */
  const choices = {
    custom: {
      icon: svg('<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>', 1.8),
      title: 'Custom bet',
      line: `Your own question and answers, ${FLAT} each`,
      go: () => bet(true),
    },
    group: {
      icon: I.trophy,
      title: 'Group bet',
      line: `Everyone picks a result, ${FLAT} each`,
      go: () => bet(false),
    },
    event: {
      icon: I.cal,
      title: 'Event or watch party',
      line: 'In person or online',
      on: () => 'group.newevent' in ACTIONS,
      go: () => ACTIONS['group.newevent']({ v: '' }),
    },
    post: {
      icon: svg(
        '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
        1.8,
      ),
      title: 'Post',
      line: 'Something for your friends to see',
      on: () => !!HOOKS.newPost,
      go: () => instead(HOOKS.newPost),
    },
    story: {
      icon: I.pluscirc,
      title: 'Story',
      line: 'A photo or words, gone after 24 hours',
      on: () => 'group.newstory' in ACTIONS,
      go: () => instead(() => ACTIONS['group.newstory']({ v: '' })),
    },
    game: {
      icon: GI.farkle,
      title: 'Challenge a friend',
      line: 'Blackjack, Farkle or Liar’s Dice',
      go: () => instead(() => ACTIONS.friendgame({ v: '' })),
    },
  };
  SHEETS.create = {
    title: 'Create',
    left: 'Cancel',
    label: 'Create',
    cls: 'fits',
    body: () =>
      `<div class="group make">${Object.entries(choices)
        .filter(([, c]) => !c.on || c.on())
        .map(
          ([v, c]) =>
            `<button class="rw" data-act="make" data-v="${v}"><i>${c.icon}</i><span class="grow">${c.title}<small>${c.line}</small></span>${I.chevR}</button>`,
        )
        .join('')}</div>`,
  };
  ACTIONS.add = () => openSheet('create');
  ACTIONS.make = d => choices[d.v].go();
}
