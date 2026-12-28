# prpht

The prpht web app, served as it is from this repository by GitHub Pages at prpht.net. There is no build step.

| Address | What | Files |
|---|---|---|
| `/` | Front page | `index.html` |
| `/beta/` | The closed beta: real accounts, on Supabase | `beta/`, `app/` |
| `/app/` | The demo: made-up data, nothing saved | `app/` |
| `/join/` | Where invite links land | `join/` |

The database and server jobs are in a separate folder, `prpht-backend`.

## Working on it

    npm install          # once: formatter and linter only, nothing the app itself uses
    npm run format       # tidy the code
    npm run stamp        # set the version numbers; run it last
    npm run check        # everything GitHub checks on each push

Serve the folder with any static server and open `/beta/` or `/app/`.

**Version numbers.** Every `?v=` comes from the contents of the file it points at. Never type one by hand: run
`npm run stamp` (or `node tools/stamp.mjs`, which needs no install). If a merge conflicts on one, keep either side and run it again.
An open app compares these numbers with the live ones to know when to refresh itself (`app/update.js`).

See [ARCHITECTURE.md](ARCHITECTURE.md) for how the code fits together.
