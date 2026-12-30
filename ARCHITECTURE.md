# How the web app fits together

Plain JavaScript and CSS. Files are classic scripts that share one global scope, so **the order they load in matters**.

## Loading

`app/index.html` loads `login.js`, which loads the demo after its password screen.

`beta/index.html` loads `api`, `saved`, `trace`, `install`, `update`, then `beta`. After sign-in `beta.js` loads the rest,
in the order of the list in its `load()` function: first the shared files, then its own.

## Shared by the demo and the beta

| File | Job |
|---|---|
| `brand.js` | Name, address, server and keys: what changes between brands |
| `rules.js` | Rules with no screen: games, odds, kick-off times. Tested in `test/rules.test.mjs` |
| `games.js` | The five house games and head to head: a model and a view for each |
| `hooks.js` | What the two versions do differently: blanks that each one fills in, and `ACTIONS`, what each tap does |
| `helpers.js` | Shared by every file: finding elements, escaping text, prices, icons. |
| `state.js` | What the app knows (`S`) and the sums made from it. |
| `dialogs.js` | Messages that slide in, questions, slide to confirm, message options, and which layer can be used. |
| `actions.js` | What people can do to a bet slip, and adding to the calendar. |
| `pager.js` | Drawing without losing scroll or focus (`morph`), and the one-card-a-swipe pager. |
| `page-foryou.js` | Faces, balances and other shared pieces, then the For You page. |
| `page-slip.js` | The Bet slip page: the board, and the slip itself. |
| `page-fixtures.js` | The Fixtures page: the run-in map. |
| `pages.js` | The bottom menu, moving between pages and drawing whichever is on show. |
| `sheets.js` | Everything that slides up from the bottom. |
| `main.js` | What a tap, a form or a key does, then start. Loaded last of the shared files. |
| `background.js` | The moving colour behind every page (WebGL 2) |
| `invites.js` | WhatsApp and text invites |

## The demo

Loaded by `login.js` and never by the beta.

| File | Job |
|---|---|
| `data.js` | Made-up fixtures, friends and chats (generated) |
| `demo-feed.js` | For You cards, price history and the board |
| `demo-slip.js` | A bet slip that settles itself, and the account page |
| `demo-groups.js` | Group bets, watch parties and friends' bets |
| `demo-friends.js` | Friends, messages, sharing and head to head |
| `demo.js` | Fills in the shared state, sheets and taps from the four above |

## The beta

These fill in what `hooks.js` leaves blank, such as `renderFriends` and `feedSlots`, and wrap a few shared functions, such as
`placeBet`. Some wrap the version before them, so moving a file in the list changes behaviour.

| File | Job |
|---|---|
| `api.js` | Sign-in session and every call to Supabase |
| `fixtures.js` | The fixtures open for betting, asked for once and shared |
| `saved.js` | The copy kept on the phone, so the app opens at once. Wraps `API.rpc`, `API.get` and `API.save` |
| `beta.js` | Sign-in steps, starting everything, bet slip, account page |
| `server-games.js` | House games decided by the server |
| `outbox.js` | Messages waiting to be sent (`Outbox`) |
| `server-social.js` | Friends and messages; `Social` is what it shares with the next two |
| `server-matches.js` | Head to head |
| `server-push.js` | Notifications |
| `server-groups.js` | Group bets, watch parties and events: what is loaded, shared as `Groups` |
| `group-bets.js` | The group bet page, its chat, and a new group bet |
| `group-events.js` | The fixtures page, watch parties and events |
| `group-actions.js` | What a tap does in all of those |
| `liars.js`, `duels.js`, `quick.js`, `solo.js` | Games against friends or the computer |
| `challenges.js` | Whose move it is, time left and wording, for every game between two people |
| `window.js` | The full-screen window that `duels`, `quick` and `table` open in |
| `minis.js`, `table.js` | Mini Games menu, roulette table |
| `foryou.js`, `stories.js` | For You feed, stories |
| `safer.js` | Limits and breaks |
| `back.js` | The phone's back button. It lists how to close every layer, so add any new full-screen view there |
| `install.js`, `update.js`, `trace.js` | Home screen prompt, self-update, record of use |
| `admin.js` | `beta/admin.html` |

## Patterns to know

- **Drawing.** Pages are template strings. `morph(element, html)` changes only what differs, so typing and animations survive.
  Put `data-key` on repeated items. `renderAll()` redraws the page on show and everything over it;
  `goPage()` draws the others as they arrive. Pass anything a person typed through `esc()`.
- **Taps.** One listener, in `main.js`. A button says `data-act="name"`, and `ACTIONS[name]` (`hooks.js`) is what happens, given the
  button's data, the button and the event. A module adds its own with `addActions('group', {...})`, and they are named `group.name`:
  `friends`, `group`, `account`, `foryou`, `invite`, `safer`, `liar`, `outbox`, `promo`, `minis`, `duels` and `quick`. Listening for
  themselves instead: the windows a game opens (`duels.js`, `quick.js`, `table.js`), questions (`dialogs.js`), the home screen card
  (`install.js`) and the sign-in page, which runs before the app has loaded.
- **Money.** Pounds on screen, pence on the server. `S.balance` is in pounds.
- **Retries.** Anything that stakes or sends carries a key or a step number, so asking again after a lost reply never does it twice.
  `API.sure` asks again once, `API.why` words the failure.
- **Account page.** Add a section by pushing a function that returns HTML to `ACCOUNT`.
- **Staying current.** By asking on a timer: messages, groups and quick games each have their own.
