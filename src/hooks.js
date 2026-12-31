/* What the demo and the beta do differently. The shared files call these; each version supplies its own, in demo*.js for
   the demo and in the server files for the beta. Until then they are blanks that are safe to call. */

/* What a tap on [data-act] does: name -> what to do, given the button's data, the button and the event. */
/** @type {Record<string, Action>} */
export const ACTIONS = {};
/* Adds a module's own actions as "group.name". `run` starts any of them, where they share a check or a way to fail. */
export function addActions(group, actions, run = (name, ...tap) => actions[name](...tap)) {
  for (const name of Object.keys(actions)) ACTIONS[`${group}.${name}`] = (...tap) => run(name, ...tap);
}

/** @type {Hooks} */
export const HOOKS = {
  /* For You */
  feedSlots: () => [], // the cards, in order: { fx } or { game }
  fixtureCard: () => '',
  accaCard: () => '', // a ready-made accumulator
  drawCharts: () => {},

  /* Bet slip */
  fixture: () => undefined, // by id, for its name
  runSimulation: () => {}, // the slip's main button

  /* Fixtures */
  clusters: () => [], // what is on the map, soonest first
  mapExpanded: () => '', // the open fixture's card
  mapHint: () => '', // the button under the map

  /* Friends */
  renderFriends: () => {},
  renderThread: () => {},
  openThread: () => {},
  reloadThread: async () => {},
  photoMessage: id => {}, // the editor, for a photo to this person
  makePost: what => {}, // the editor, for a photo with bets on it for your profile
  openAccount: () => {},
  sendMessage: () => {},
  shareBet: () => {},

  newPost: null, // the form for a new post; until there is one, the + leaves it out

  /* Group bets */
  sheetSweep: () => '',
  createGroupBet: () => false, // true once made, which closes the form

  /* Head to head */
  matchHTML: () => '',
  pickerHTML: () => '',

  /* Drawn or done by the shared files, and added to by the beta: wrap the one before, never replace it unseen */
  placeBet: () => {},
  goPage: () => {},
  renderBar: () => {},
  renderForYou: () => {},
  gameCard: () => '',
  boardButton: () => '', // to a game's leaderboard, where there are any
  mapNode: () => '',
  pageFixtures: () => '',
};
