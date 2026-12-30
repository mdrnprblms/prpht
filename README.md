# prpht

The prpht web app, published from this repository by GitHub Pages at prpht.net. The scripts are written in `src/` and built into
`app/`; the built files are committed, because GitHub Pages publishes what is here as it is.

| Address | What | Files |
|---|---|---|
| `/` | Front page | `index.html` |
| `/beta/` | The closed beta: real accounts, on Supabase | `beta/`, `src/`, styles in `app/` |
| `/app/` | The demo: made-up data, nothing saved | `app/`, `src/` |
| `/join/` | Where invite links land | `join/` |

The database and server jobs are in a separate folder, `prpht-backend`.

## Working on it

    npm ci               # once: the build, formatter, linter and type check. The app itself uses no packages
    npm run dev          # the site on this computer, with the scripts built afresh on every reload
    npm run format       # tidy the code
    npm run build        # build the scripts and set the version numbers; run it last, and commit what it makes
    npm run check        # everything GitHub checks on each push

**Never edit `app/*.js`.** Change `src/` and build. If a merge conflicts in one, keep either side and build again.

**Version numbers.** Every `?v=` comes from the contents of the file it points at. Never type one by hand: run
`npm run build`. If a merge conflicts on one, keep either side and run it again.
An open app compares these numbers with the live ones to know when to refresh itself (`src/update.js`).

See [ARCHITECTURE.md](ARCHITECTURE.md) for how the code fits together.
