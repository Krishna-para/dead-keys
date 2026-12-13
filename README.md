# Dead Keys

A dark, cinematic zombie typing game that trains real typing skill.
Zombies walk toward your ninja carrying words or whole sentences. **Every correct key fires a shot; finish the text to kill.** A typo jams your weapon.

The name: a *dead key* is a real keyboard key that types nothing on its own, and here the keys fight the dead.

Built with **React (Vite)**, **Node.js + Express** and **SQLite**.

## Features

- **Level path to pro speed:** 10 levels from Recruit (20 WPM) to Grandmaster (100 WPM). Clear a level by hitting its target WPM with 95%+ accuracy. Zombies arrive exactly as fast as someone typing at the target can clear them, and a faster typist is never left waiting.
- **Hordes:** every level sends a group of zombies at once (first at 15 s, then every 25 s), 3 at level 1 up to 6 at level 10, paced so a player at the target speed can clear them.
- **What to type:** Words, Sentences (a brute zombie carries a whole sentence), Quotes, or Code. Toggles for punctuation, numbers and capitals. Sessions of 30, 60 or 120 seconds, or Endless.
- **Two environments:** Tactical City (cyan, clean HUD) and Dark Horror (blood red, fog, film grain). The whole interface, fonts and sounds switch with it.
- **Real weapon feel:** muzzle flash, tracer rounds, ejected shell casings, impact sparks, recoil and screen shake. SMG, shuriken and kunai.
- **Sound:** layered gunshots, casing tinks, hits, zombie growls, ambience per environment, all generated in the browser (no files needed). Real recordings can be dropped in; see `client/public/sounds/README.md`.
- **Training data:** weak-key tracking (your weak keys appear more often), a debrief with a WPM chart, consistency, typos and a keyboard heatmap, and a stats dashboard.
- **Loadout:** 4 characters with perks and 3 weapons, unlocked by level, plus gear colours.

## Quick start (VS Code)

Requires **Node.js 22 or newer** (`node -v`).

```bash
npm install        # installs client and server (npm workspaces)
npm run dev        # starts both: React on :5173, Express on :4000
```

Open **http://localhost:5173**. The React dev server forwards `/api` calls to Express, and edits reload instantly.

In VS Code: press `Ctrl+Shift+B` to run the dev task, or use the "Debug server + browser" launch configuration (F5) to debug both sides.

Tip: open the game with `http://localhost:5173/?unlock=1` to play every level and use every character and weapon without unlocking them.

## Scripts (run in the project root)

| Command | What it does |
|---|---|
| `npm run dev` | Client and server with hot reload |
| `npm run build` | Builds the React app into `client/dist` |
| `npm start` | Runs Express only. If `client/dist` exists it serves the game too (production mode) |
| `npm test` | Server API tests (Node's built-in test runner) |
| `npm run docker:up` | `docker compose up --build` |

## Run with Docker (plays the same everywhere)

```bash
docker compose up --build
```

Open **http://localhost:4000**. One container runs Express, which serves the built React app and the API. Your SQLite database lives in a Docker volume (`dead-keys-data`), so progress survives restarts.

Without compose:

```bash
docker build -t dead-keys .
docker run -p 4000:4000 -v dead-keys-data:/app/data dead-keys
```

## Project structure

```
dead-keys/
├─ package.json            root scripts + npm workspaces
├─ Dockerfile              multi-stage: build React, run Express
├─ docker-compose.yml
├─ .npmrc                  skips install scripts (see "Troubleshooting")
├─ .vscode/                tasks, debug configs, recommended extensions
│
├─ client/                 React app (Vite)
│  ├─ public/sounds/       optional sound files + manifest.json
│  └─ src/
│     ├─ main.jsx, App.jsx           entry, fonts, routes
│     ├─ pages/                      Menu, Setup, Game, Debrief, Loadout, Stats, Leaderboard, Settings, HowToPlay
│     ├─ components/                 Stage (scales the 1440x720 layout), SceneBackdrop, HUD, WpmChart, KeyHeatmap, LevelPath...
│     ├─ context/ hooks/ services/   settings, progress (server + offline fallback), API calls
│     ├─ data/                       levels, options, characters, weapons
│     ├─ styles/                     theme.css (both environments), ui.css, hud.css
│     └─ game/                       the game engine: plain JavaScript, no React
│        ├─ engine.js                game loop, shooting, kills, timed sessions, results
│        ├─ spawner.js               target-WPM pacing, zombie types, brutes
│        ├─ input.js                 keyboard: target lock, typos, jam
│        ├─ audio.js                 synthesised sound + optional files + ambience
│        ├─ keyStats.js              WPM, accuracy, consistency, weak keys
│        ├─ content/                 word, sentence, quote and code lists + weak-key picker
│        ├─ themes/                  tactical.js, horror.js (backgrounds, colours)
│        └─ render/                  figures (silhouettes), fx (shots, casings, sparks), labels
│
└─ server/                 Express + SQLite
   ├─ src/
   │  ├─ index.js, app.js            start-up and Express setup
   │  ├─ config/                     env.js, db.js (creates and upgrades the schema)
   │  ├─ routes/ controllers/ models/ middleware/
   │  └─ utils/                      validators.js, levels.js (clear rule)
   └─ test/api.test.js               API tests (in-memory database)
```

The game engine (`client/src/game`) knows nothing about React. React shows the menus and HUD and starts or stops the engine through `useGameLoop`.

## API

Every request except `/api/health` and `/api/leaderboard` needs an `X-Player-Id` header. The browser creates a random id once and stores it in `localStorage` (there are no accounts yet).

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | health check (used by Docker) |
| `GET /api/progress` | totals (incl. highest level cleared), per-key stats, last 30 runs |
| `POST /api/runs` | save a finished run, merge its per-key stats, and decide if it cleared its level |
| `GET /api/runs?limit=` | recent runs |
| `PUT /api/player` | set your leaderboard name `{ "name": "..." }` |
| `DELETE /api/progress` | delete your runs and key stats |
| `GET /api/leaderboard?mode=words` | best run per player for a mode |

If the server is not reachable, the game still works: runs are saved in `localStorage` and the menu shows a small notice.

The game used to be called Typing Ninja: an old `server/data/typing-ninja.db` is renamed to `dead-keys.db` automatically, so progress is kept.

Database tables (see `server/src/config/db.js`): `players`, `runs`, `key_stats`. A database from the first version is upgraded automatically the first time the new server starts (old runs are kept). The file is `server/data/dead-keys.db` (or `/app/data/...` in Docker). Open it in VS Code with the SQLite extension.

## Configuration

Copy `.env.example` to `.env`:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | Express port |
| `DB_PATH` | `server/data/dead-keys.db` | SQLite file |

## Ideas for next steps

- Accounts (replace `server/src/middleware/player.js`) so progress follows you across devices.
- More characters in `client/src/data/characters.js` (their effects live in `kill()` in `engine.js`).
- More sentences or quotes in `client/src/game/content/lists.js`. A new content type also needs an entry in `client/src/data/options.js` and in the server's `MODES` in `server/src/utils/validators.js`.
- A third environment: copy `client/src/game/themes/tactical.js`, add it to `themes/index.js`, `data/options.js` and `styles/theme.css`.
- Rhythm mode, a "blind mode" that hides what you type, or a daily challenge using the same seed for everyone.

## Notes and limitations

- The leaderboard trusts the browser, so scores can be faked. That is fine for friends and family; for a public game, the server would need to verify runs.
- The game needs a physical keyboard.

## Troubleshooting

- **`npm install` complains about the Node version:** this project needs Node 22+ (`better-sqlite3` and Vite require it).
- **Port already in use:** change `PORT` in `.env` (and the proxy target in `client/vite.config.js`), or stop the other program.
- **Why `.npmrc` has `ignore-scripts=true`:** `better-sqlite3` ships prebuilt binaries, but `npm ci` would still try to compile it from source (needing Python and a C++ compiler). Skipping install scripts avoids that. If you add a dependency that really needs an install script, remove that line.
- **Sound does not play:** browsers allow audio only after a click or key press. Start the game with the Play button.
