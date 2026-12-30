/* What the demo and the beta do differently. The shared files call these; each version supplies its own, in demo*.js for
   the demo and in the server files for the beta. Until then they are blanks that are safe to call. */

/* What a tap on [data-act] does: name -> what to do, given the button's data, the button and the event. */
const ACTIONS = {};
/* Adds a module's own actions as "group.name". `run` starts any of them, where they share a check or a way to fail. */
function addActions(group, actions, run = (name, ...tap) => actions[name](...tap)) {
  for (const name of Object.keys(actions)) ACTIONS[`${group}.${name}`] = (...tap) => run(name, ...tap);
}

/* For You */
let feedSlots = () => []; // the cards, in order: { fx } or { game }
let fixtureCard = () => '';
let accaCard = () => ''; // a ready-made accumulator
let drawCharts = () => {};

/* Bet slip */
let fixture = () => undefined; // by id, for its name
let runSimulation = () => {}; // the slip's main button

/* Fixtures */
let clusters = () => []; // what is on the map, soonest first
let mapExpanded = () => ''; // the open fixture's card
let mapHint = () => ''; // the button under the map

/* Friends */
let renderFriends = () => {};
let renderThread = () => {};
let openThread = () => {};
let sendMessage = () => {};
let shareBet = () => {};

/* Group bets */
let sheetSweep = () => '';
let createGroupBet = () => false; // true once made, which closes the form

/* Head to head */
let matchHTML = () => '';
let pickerHTML = () => '';
