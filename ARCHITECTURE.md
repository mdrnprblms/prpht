# How the web app fits together

Plain JavaScript modules in `src/` and CSS in `app/`. No framework.

## Working on it

`npm ci` once, then:

| Command | Does |
|---|---|
| `npm run dev` | Serves the site on this computer, with the scripts built afresh on every reload |
| `npm run format` | Tidies the layout of the code |
| `npm run build` | Makes the files the pages load, and sets every `?v=`. Run it after any change, and commit what it makes |
| `npm run check` | Formatting, lint, types, that the built files are up to date, and the tests. GitHub runs the same |

**`app/*.js` is built. Never edit it: change `src/` and build.** GitHub Pages publishes the `main` branch as it is, which is why
the built files are committed. If a merge conflicts in one, keep either side and build again.

## Loading

Four files start a page, and each is built, with everything it imports, into one file of the same name in `app/`:
`beta.js` for `beta/index.html`, `admin.js` for `beta/admin.html`, `login.js` for `app/index.html`, and `demo.js`, which `login.js`
loads after its password.

**Importing any other file starts nothing.** It may fill in its own places in `HOOKS` and `ACTIONS`, but anything that listens, repeats or
draws is in a function that one of the four calls: `startApp()` for the shared parts, then `useGroups()`, `useDuels()` and so on.
A test holds this. The exceptions are `install.js` and `saved.js`, needed before sign-in. So files may import each other freely, in either
direction, as long as nothing imported is used until something is called.

## Shared by the demo and the beta

| File | Job |
|---|---|
| `brand.js` | Name, address, server and keys: what changes between brands |
| `rules.js` | Rules with no screen: games, odds, kick-off times. Tested in `test/rules.test.mjs` |
| `games.js` | The five house games and head to head: a model and a view for each |
| `finale.js` | How a game ends: the win, loss and tie animations, and which endings have been watched |
| `skins.js` | Card backs and dice to choose from, and the founders set |
| `hooks.js` | `HOOKS`, what the two versions do differently: blanks that each one fills in. And `ACTIONS`, what each tap does |
| `types.d.ts` | The shapes of the main things, for the type check |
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
| `create.js` | The + in the bottom menu: what can be made, and which form each opens. |
| `main.js` | What a tap, a form or a key does, and `startApp()`. |
| `background.js` | The moving colour behind every page (WebGL 2) |
| `invites.js` | WhatsApp and text invites |

## The demo

Built into `app/demo.js`, and never part of the beta.

| File | Job |
|---|---|
| `data.js` | Made-up fixtures, friends and chats (generated) |
| `demo-feed.js` | For You cards, price history and the board |
| `demo-slip.js` | A bet slip that settles itself, and the account page |
| `demo-groups.js` | Group bets, watch parties and friends' bets |
| `demo-friends.js` | Friends, messages, sharing and head to head |
| `demo.js` | Fills in the shared state, sheets and taps from the four above, then starts |

## The beta

These fill in what `HOOKS` leaves blank, such as `HOOKS.renderFriends`, and wrap a few of its shared functions, such as `HOOKS.placeBet`.
Some wrap the version before them, so the order `load()` and `start()` in `beta.js` call them in matters.

| File | Job |
|---|---|
| `api.js` | Sign-in session and every call to Supabase |
| `fixtures.js` | The fixtures open for betting, asked for once and shared |
| `saved.js` | The copy kept on the phone, so the app opens at once. Wraps `API.rpc`, `API.get` and `API.save` |
| `beta.js` | Sign-in steps, starting everything, bet slip, account page |
| `news.js` | Asks the server what is new, in one request for every screen that wants to know |
| `server-games.js` | House games decided by the server |
| `outbox.js` | Messages waiting to be sent (`Outbox`) |
| `server-social.js` | Friends and messages; `Social` is what it shares with the next two |
| `server-matches.js` | Head to head |
| `game-boards.js` | A leaderboard for each game, by wins or best score |
| `leaderboard.js` | Every tester by balance, from the top of the Friends page |
| `tavern.js`, `tavern-games.js` | On trial: the games across a table, another view of the same models. `tavern.js` has Farkle and what the tables share, `tavern-games.js` the rest, and `tavern-art.js` the woodcut pictures |
| `tavern-flip.js` | The coin on Coin Flip's table: held, flicked and drawn |
| `tavern-toss.js` | How a coin flies, bounces and settles, and how it comes to agree with the server. No screen |
| `golf.js` | Mini golf, on trial: aiming, the picture and the scorecard |
| `golf-course.js` | Mini golf's holes, how the ball moves, and the pretend player who sets par. No screen, and the same on every device |
| `tarot.js` | The day's tarot card in For You |
| `tarot-cards.js` | What each tarot card says, and the dealing of one a day. Pictures are in `app/cards/` |
| `server-push.js` | Notifications |
| `server-groups.js` | Group bets, watch parties and events: what is loaded, shared as `Groups` |
| `group-bets.js` | The group bet page, its chat, and a new group bet |
| `group-events.js` | The fixtures page, watch parties and events |
| `calendar.js` | Draws the fixtures page as a month, and the card for one day |
| `group-actions.js` | What a tap does in all of those |
| `liars.js`, `duels.js`, `quick.js`, `solo.js` | Games against friends or the computer |
| `omens.js` | Omens, a live tarot game for two to four friends: its lobby, the table and the reveal. Cards are in `app/cards/` |
| `challenges.js` | Whose move it is, time left and wording, for every game between two people |
| `window.js` | The full-screen window that `duels`, `quick` and `table` open in |
| `minis.js`, `table.js` | Mini Games menu, roulette table |
| `foryou.js`, `stories.js` | For You feed, stories |
| `taste.js` | The order of the For You feed, from someone's own bets and likes |
| `share.js` | A bet or your own story as a picture, for a friend in prpht, Instagram, TikTok, Snapchat and the rest |
| `safer.js` | Limits and breaks |
| `back.js` | The phone's back button. It lists how to close every layer, so add any new full-screen view there |
| `install.js`, `update.js`, `trace.js` | Home screen prompt, self-update, record of use |
| `admin.js` | `beta/admin.html` |

## Patterns to know

- **What each version changes.** An imported function cannot be replaced, so anything the demo or the beta supplies or wraps is in `HOOKS`,
  and is always called as `HOOKS.name()`. To wrap one: `const before = HOOKS.goPage; HOOKS.goPage = i => { ...; before(i); }`.
- **Types.** Checked from the code and its `/** @type */` notes; the files stay JavaScript. Add a note where the check cannot tell.
- **Drawing.** Pages are template strings. `morph(element, html)` changes only what differs, so typing and animations survive.
  Put `data-key` on repeated items. `renderAll()` redraws the page on show and everything over it;
  `goPage()` draws the others as they arrive. Pass anything a person typed through `esc()`.
- **Taps.** One listener, in `main.js`. A button says `data-act="name"`, and `ACTIONS[name]` (`hooks.js`) is what happens, given the
  button's data, the button and the event. A module adds its own with `addActions('group', {...})`, and they are named `group.name`:
  `friends`, `group`, `account`, `foryou`, `invite`, `safer`, `liar`, `outbox`, `promo`, `minis`, `duels`, `quick` and `omens`. Listening for
  themselves instead: the windows a game opens (`duels.js`, `quick.js`, `omens.js`, `table.js`), questions (`dialogs.js`), the home screen card
  (`install.js`) and the sign-in page, which runs before the app has loaded.
- **Money.** Pounds on screen, pence on the server. `S.balance` is in pounds.
- **Retries.** Anything that stakes or sends carries a key or a step number, so asking again after a lost reply never does it twice.
  `API.sure` asks again once, `API.why` words the failure.
- **Account page.** Add a section by pushing a function that returns HTML to `ACCOUNT`.
- **Staying current.** Through `news.js`: a screen registers the database function it needs with `News.part(name, {...})` and how often it
  is wanted. One request asks for all of them, and is sent only what changed. Do not add another timer that asks the server.
