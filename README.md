<div align="center">

# DEAD KEYS

**A dark, cinematic zombie typing game that actually trains your typing.**

Every correct key fires a shot. Finish the word to drop the zombie. One typo jams your weapon.

[**▶ Play it live**](https://dead-keys-server-production.up.railway.app) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run locally](#getting-started) &nbsp;·&nbsp; [Architecture](#architecture)

![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-multi--stage-2496ED?logo=docker&logoColor=white)
![Railway](https://img.shields.io/badge/Deployed%20on-Railway-0B0D0E?logo=railway&logoColor=white)

<img src="docs/screenshots/menu.jpg" alt="Dead Keys main menu: a ninja silhouette facing zombies in a night city" width="900">

</div>

> **Why the name?** A *dead key* is a real keyboard key that types nothing on its own. Here, every key fights the dead.

---

## Why I built it

Typing tests are boring, and most typing games reward mashing keys. Dead Keys is built around how typing actually improves:

- **Accuracy before speed:** a typo jams your weapon, so clean typing is the fastest way to win.
- **Practice your weak spots:** the game tracks every key you miss or hit slowly and feeds you more words that use them.
- **The right level of pressure:** each level has a target speed, and zombies arrive exactly as fast as someone typing at that speed can clear them.
- **Feedback you can act on:** after every run you get a WPM chart, consistency score and a heatmap of your mistakes.

## Screenshots

| Tactical City | Dark Horror |
|---|---|
| <img src="docs/screenshots/gameplay-tactical.jpg" alt="Typing a sentence carried by a brute zombie, with tracer rounds and shell casings" width="440"> | <img src="docs/screenshots/gameplay-horror.jpg" alt="Dark Horror environment: a horde of zombies with sentence plates in a foggy graveyard" width="440"> |
| **Mission setup and level path** | **Debrief after a run** |
| <img src="docs/screenshots/setup.jpg" alt="Setup screen with content type, options, session, environment, level path and zombie speed" width="440"> | <img src="docs/screenshots/debrief.jpg" alt="Debrief screen with WPM over time, stats and an error heatmap keyboard" width="440"> |
| **A level 10 horde** | **Loadout** |
| <img src="docs/screenshots/horde.jpg" alt="A level 10 horde arriving at once, each zombie with a different first letter" width="440"> | <img src="docs/screenshots/loadout.jpg" alt="Loadout screen with characters, weapons and gear colours" width="440"> |

## Features

**Gameplay**
- Type the first letter of any zombie's text to lock on, then every correct key fires a shot.
- **Brute zombies** carry a whole sentence, so spaces, punctuation and rhythm all count.
- **Hordes:** every level sends a group of 3–6 zombies at once (first at 15 s, then every 25 s), paced so they're always clearable at the target speed.
- Zombie types: runners, tanks and armored zombies that hide letters as `_`.
- Real weapon feel: muzzle flash, tracer rounds, ejected shell casings, impact sparks, recoil and screen shake.

**Multiplayer races**
- **Race 1 to 3 friends live.** Create a room, share the invite link (or the 6-letter code), and everyone joins a lobby.
- The host picks the mode, level (1–28) and length (1, 2 or 4 minutes). Everyone races as the same character with the same weapon, against **the same zombies and words**.
- Each racer gets their own colour. A **live race track** shows everyone's position (correct characters typed) against a target-pace line, with WPM and accuracy, while you type.
- A versus countdown before the race and a **podium** with the full ranking after it.
- Ranking: reaching the end first, then 90%+ accuracy, then the highest WPM. Races don't count toward levels, but wins of signed-in players count on the **Race wins** board and for badges.

**Live**
- **Playing now:** the menu shows how many people are online right now, in one line.
- **Online page:** the numbers (playing now, racing, solo, today's peak), who is online and what they're doing (in the menu, playing solo, in a race lobby, racing), with a **Challenge** button. A challenge pops up for the other player for 15 seconds; accepting puts you both in a private room. Nobody is interrupted during a game.
- **Live activity** on the same page: level clears, new ranks, personal bests and race wins as they happen.
- **Open races and Quick match:** public rooms are listed on the race page; Quick match joins the one nearest your level, or opens one.
- Privacy switches in Settings: hide from the online list, turn challenges off, keep out of the feed. Other players only ever see your callsign.

**Accounts and profiles**
- **Sign in with Google**, or keep playing as a guest. The first sign-in brings everything played as a guest into the account; signing in on another device adds that device's guest runs too.
- A short **welcome**: pick a unique **callsign** (checked while you type, while the ninja shoots a zombie for every letter), pick a **picture**, then see your progress counted up with your first badges.
- Pictures: a **ninja in your colour** (default), your **Google photo** (only if you choose it) or an **uploaded photo**, cropped in the browser. Other players can report an uploaded photo; after 3 reports it's hidden, and the game owner can remove one.
- **Profile page** for every signed-in player (`/p/<callsign>`), made to be shared: rank, best WPM per mode, levels, a 30-day speed chart, race record and **15 badges**.
- Other players only ever see your callsign and picture. Your email is never shown to anyone but you. A **privacy page** (`/privacy`) explains what is stored, and **Delete my account** (Edit profile) removes everything at once.

**Training**
- **28-level path** per mode, 3 WPM apart: 20 WPM (Recruit I) to 101 WPM (Grandmaster IV). Code targets are 70% of that (14 to 71 WPM).
- Each mode (Words, Sentences, Quotes, Code) has its **own progress**; characters and weapons unlock with your best level in any mode.
- Over 1,500 words, 145 sentences, 68 quotes and 190 code snippets, dealt like a shuffled deck so nothing repeats until the pool runs out.
- Content: **Words, Sentences, Quotes or Code**, with toggles for punctuation, numbers and capitals.
- Sessions of 30, 60 or 120 seconds, or Endless.
- Zombie speed: By level, Normal, Fast or Insane, plus an optional speed-up every 20 seconds.
- Weak-key training, a WPM-over-time chart, a consistency score and an error heatmap.

**Presentation**
- Two environments, **Tactical City** and **Dark Horror**, with their own colours, fonts, backgrounds and ambience.
- Sound generated in the browser with the Web Audio API: layered gunshots, casing clinks, zombie growls and ambience. No audio files are required; real recordings can be dropped in.
- Loadout: 4 characters with perks and 3 weapons (SMG, shuriken, kunai), unlocked by level.
- **Leaderboard for signed-in players**, with three boards: **All time** (per mode, ranked by highest level cleared, then best WPM, then accuracy), **This week** (best WPM since Monday, resets every week) and **Race wins**. Your own rank is shown even outside the top 50. Guests see a sign-in screen instead. Plus a stats dashboard.
- Works offline: if the server is unreachable, progress is saved in the browser.

## How it works

### Clearing a level
A run clears its level when **all three** are true:

1. **Speed:** WPM at or above the level's target.
2. **Accuracy:** 95% or higher.
3. **Finished:** a timed session survived to the end, or 60+ seconds of Endless.

Target WPM = **20 + 3 × (level − 1)**. Code targets are 70% of that, because symbols are slower for everyone.
The 28 levels are grouped into 7 ranks of 4: Recruit, Cadet, Scout, Operative, Shadow, Phantom, Grandmaster (I to IV).

| Level | Name | Words / Sentences / Quotes | Code | Unlocks when reached |
|---:|---|---:|---:|---|
| 1 | Recruit I | 20 WPM | 14 WPM | Shadow, SMG |
| 4 | Recruit IV | 29 WPM | 20 WPM | Shuriken |
| 6 | Cadet II | 35 WPM | 25 WPM | Fire character |
| 9 | Scout I | 44 WPM | 31 WPM | Kunai |
| 12 | Scout IV | 53 WPM | 37 WPM | Ice character |
| 14 | Operative II | 59 WPM | 41 WPM | |
| 18 | Shadow II | 71 WPM | 50 WPM | Thunder character |
| 21 | Phantom I | 80 WPM | 56 WPM | |
| 28 | Grandmaster IV | 101 WPM | 71 WPM | |

Every mode has its own progress through the levels. Characters and weapons unlock with the highest level unlocked in any mode.

The server decides whether a run cleared its level, using the same rule as the client. Both import it from `shared/levels.js`.

A database saved by the old 10-level version is converted once when the new server starts: each run's level becomes the highest new level whose target the old level's target already beat, in the same mode (for example old level 5, 40 WPM, becomes Words level 7, 38 WPM).

### Pacing
- The gap between zombies equals the time a player typing at the target WPM needs for the previous text. Players at the target keep up exactly, and slower players get overrun.
- When the field is empty, the next zombie spawns immediately, so fast typists are never left waiting.
- WPM counts correct characters plus one for each finished word (the space), divided by 5, per minute, the same way typing tests count.

### Weak-key training
Every keystroke updates per-key stats (attempts, errors, time between keys). A key's *weakness* combines its error rate with how much slower it is than your average. Word picking is weighted by weakness, so the keys you struggle with show up more until they improve. Old data decays so the stats follow how you type now.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React UI<br/>menus, HUD, debrief]
    ENG[Game engine<br/>plain JS + canvas]
    LS[(localStorage<br/>offline copy)]
    UI <--> ENG
    UI --> LS
  end
  subgraph Server[Express on Node.js]
    API[REST API<br/>validation, rate limit]
    DB[(PostgreSQL<br/>Neon in production)]
    API --> DB
  end
  UI -- "/api/*" --> API
  Server -- "serves the built React app" --> Browser
```

- **The game engine knows nothing about React.** `client/src/game/` is plain JavaScript drawing on a `<canvas>`. React starts and stops it through one hook (`useGameLoop`) and receives HUD snapshots about 10 times a second, so the game loop never re-renders React.
- **One deployable unit.** A multi-stage `Dockerfile` builds the React app, then runs Express, which serves both the game and the API on one port.
- **No accounts.** Each browser gets a random player ID, sent in an `X-Player-Id` header.

### Multiplayer races

Races use **Socket.io** on the same port as the API. No game runs on the server: each browser runs its own game, and the server only manages rooms, starts races and passes progress around.

1. The host creates a room (`room:create`) and shares `/race/<code>`. Friends join with `room:join` (2–4 players).
2. The host starts the race. The server picks a random **seed** and sends it to everyone with a 3-second countdown (`race:start`).
3. The word picker and the spawner draw from a seeded random generator (`client/src/game/rng.js`), so the same seed gives every player the same words, zombie types, lanes and hidden letters. Weak-key practice is off in races so nothing differs between players. Effects and sounds still use `Math.random`.
4. Each browser sends its WPM, accuracy, kills and lives about 4 times a second (`race:progress`), and its result at the end (`race:finish`).
5. When everyone has finished (or left), the server ranks the racers (`shared/race.js`) and sends `race:results`.

Rooms live in memory, which suits a single server; a redeploy ends running races. Each browser tab races as its own player, so a race can be tested in two tabs. A player who reloads mid-race rejoins the room and sits that race out.

### Live features

`server/src/live/liveServer.js` shares the same Socket.io connection, which the client opens once for the whole app (`client/src/context/LiveContext.jsx`).

- Each page reports what you're doing (`live:status`: menu, solo, lobby, race; a tab hidden for 30 s or idle for 5 min is *away*). Two tabs of one player count once.
- The server sends counts to everyone at most every 3 s (`live:summary`). The day's peak is stored in the `meta` table so a restart keeps it.
- The online list is sent only when asked (`live:who`, top 30). Players appear by callsign and a random handle; their player ID (which saves runs) never leaves the server.
- Challenges (`live:challenge` / `live:answer`): one every 20 s per player, one waiting per target, gone after 15 s, refused while the target is in a game.
- The feed takes saved runs (an `EventEmitter` on the Express app) and race starts/wins, lets out at most one line every 1.5 s and one per player every 30 s, and replays the last 12 to new arrivals.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 19, React Router, Vite, Canvas 2D, Web Audio API, self-hosted fonts (Fontsource) |
| Backend | Node.js 22, Express 5, Socket.io, PostgreSQL (`pg`, Neon in production, PGlite locally), Helmet, express-rate-limit |
| Testing | Node's built-in test runner (API tests on an in-memory database, live features with real Socket.io clients) |
| DevOps | Docker (multi-stage), Docker Compose, Railway (volume + health check), npm workspaces |

## Getting started

**Requirements:** Node.js 22 or newer.

```bash
git clone https://github.com/Krishna-para/dead-keys.git
cd dead-keys
npm install
npm run dev
```

Open **http://localhost:5173**. Vite serves the React app and forwards `/api` to Express on port 4000. Both reload when you save.

> Tip: add `?unlock=1` to the address to try every level, character and weapon without unlocking them.

### Run with Docker

```bash
docker compose up --build
```

Open **http://localhost:4000**. The database is kept in the `dead-keys-data` volume.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Client and server with hot reload |
| `npm run build` | Builds the React app into `client/dist` |
| `npm start` | Runs Express only (serves `client/dist` if it exists) |
| `npm test` | Server API tests |
| `npm run docker:up` | `docker compose up --build` |

### Accounts

- **Sign in with Google** uses Google Identity Services. The browser gets a signed token from Google; the server checks it with Google's library (`google-auth-library`) against the `GOOGLE_CLIENT_ID` before trusting it (`server/src/auth/google.js`).
- The server then keeps the player signed in with a random token in an **httpOnly, SameSite=Lax cookie**; the database stores only its SHA-256 hash (`server/src/auth/session.js`). Guests still use their random `X-Player-Id`.
- A signed-in player is an ordinary player row with a Google account attached, so all existing queries keep working. Linking and merging guest progress happen in one transaction (`server/src/models/account.model.js`).
- Callsigns are unique among signed-in players in any capitalisation (a partial unique index on `lower(name)`). A guest can't race under a signed-in player's callsign.
- Uploaded pictures are resized to 256×256 in the browser, checked by their first bytes on the server (JPG, PNG or WebP only) and stored in Postgres.
- Badges are worked out from the player's history after every saved run and race, and announced in the live feed.

## Deployment (Railway)

1. **New Project → Deploy from GitHub repo**, then pick this repository.
2. Keep **one** service with an empty Root Directory, and set **Builder** to **Dockerfile**. Remove any start command or watch paths Railway suggests.
3. Create a Postgres database (for example a free [Neon](https://neon.com) project in the same region) and add its connection string as the variable **`DATABASE_URL`**.
4. Optional: attach a **volume** at `/app/data` with the variable `RAILWAY_RUN_UID=0`. It is only needed if you are moving from the old SQLite version: on the first start, the server copies `/app/data/dead-keys.db` into Postgres once.
5. Set the healthcheck path to `/api/health`.
6. **Settings → Networking → Generate Domain**.
7. For Google sign-in: create a **Web application** OAuth client in Google Cloud (Google Auth Platform → Clients), add your site's address (and `http://localhost` and `http://localhost:5173` for development) under **Authorized JavaScript origins**. On **Branding**, set the home page to your site, the privacy policy to `<your site>/privacy` and add your site's domain under **Authorized domains**; then **Audience → Publish app**, and set the variable **`GOOGLE_CLIENT_ID`**. Optionally set **`ADMIN_EMAIL`** to your Google email to be able to remove uploaded pictures.

Every push to `main` redeploys automatically. Railway sets `PORT`, and the server uses it.

## Project structure

```
dead-keys/
├─ Dockerfile, docker-compose.yml, package.json (npm workspaces)
├─ shared/levels.js          the 28-level path, used by both client and server
├─ shared/race.js            race rules: players, lengths, ranking
├─ client/                    React app (Vite)
│  ├─ public/sounds/          optional recordings + manifest.json
│  └─ src/
│     ├─ pages/               Menu, Setup, Game, Race, Online, Debrief, Loadout, Stats, Leaderboard, Settings, HowToPlay,
│     │                       SignIn, Welcome (also Edit profile), Profile
│     ├─ components/          Stage (scales a 1440×720 layout), HUD, WpmChart, KeyHeatmap, LevelPath…
│     ├─ context/ hooks/      settings, progress (server + offline fallback), useGameLoop
│     ├─ data/                levels, options, characters, weapons
│     ├─ styles/              theme.css (both environments), ui.css, hud.css
│     └─ game/                engine (no React)
│        ├─ engine.js         loop, shooting, kills, sessions, results
│        ├─ spawner.js        target-WPM pacing, zombie types, hordes
│        ├─ rng.js            seeded random numbers (same game for every racer)
│        ├─ input.js          target lock, typos, weapon jam
│        ├─ audio.js          synthesised sound + optional files
│        ├─ keyStats.js       WPM, accuracy, consistency, weak keys
│        ├─ content/          words, sentences, quotes, code + shuffle-bag picker
│        ├─ themes/           tactical.js, horror.js
│        └─ render/           silhouettes, effects, word labels
└─ server/                    Express + PostgreSQL
   ├─ src/                    routes, controllers, models, middleware, config, utils
   ├─ src/race/raceServer.js  multiplayer rooms and races (Socket.io)
   ├─ src/live/liveServer.js  who's online, challenges, activity feed
   ├─ src/auth/               Google token check, sessions (cookie)
   └─ test/                   api, accounts, leaderboard, live, race, import
```

## API

Guests send an `X-Player-Id` header; signed-in players are recognised by their session cookie.

Rate limits are per player (240 requests and 30 saved runs a minute), plus 3,000 requests a minute per address against floods. Behind a proxy such as Railway, set `TRUST_PROXY` so the server sees each player's real address (it defaults to 1 hop when it detects Railway).

| Method & path | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `GET /api/progress` | Totals, highest level cleared per mode (`totals.levels`), per-key stats, last 30 runs |
| `POST /api/runs` | Save a run, merge its key stats, and return whether it cleared its level |
| `GET /api/runs?limit=` | Recent runs |
| `PUT /api/player` | Set your leaderboard name |
| `DELETE /api/progress` | Delete your runs and stats |
| `GET /api/leaderboard?board=all\|week\|races&mode=words&limit=50` | Signed-in players only (guests get 401). `all`: ranked by highest level cleared, then best WPM (90%+ accuracy runs first), then accuracy. `week`: best WPM this week. `races`: race wins. Returns `{ total, rows, you }`; `you` is your own row even outside the top. Cached for 5 seconds |
| `GET /api/config` | The Google Client ID for the sign-in button |
| `POST /api/auth/google` | Sign in with a Google credential; brings the guest's progress across |
| `POST /api/auth/logout`, `GET /api/auth/me` | Sign out; who is signed in |
| `GET /api/callsign?name=` | Is this callsign free? |
| `PUT /api/me` | Change callsign, ninja colour or picture choice |
| `DELETE /api/me` | Delete your account and all its data |
| `PUT /api/me/picture`, `DELETE /api/me/picture` | Upload (image body, max 200 KB) or remove your picture |
| `GET /api/players/:name` | Public profile: stats, badges, 30-day chart (no email, no ids) |
| `POST /api/players/:name/report` | Report an uploaded picture (hidden after 3 reports) |
| `GET /api/avatars/:name` | An uploaded picture |

## Database

The game stores players, runs and per-key stats in **PostgreSQL**:

- **Production:** a managed Postgres (Neon), reached through `DATABASE_URL` with a small connection pool (`server/src/db/database.js`).
- **Local development and tests:** [PGlite](https://pglite.dev), real Postgres compiled to WebAssembly that runs inside Node. Nothing to install: `npm run dev` keeps its data in `server/data/pglite`.
- **Moving from SQLite:** the game first stored everything in one SQLite file. When the server starts and its Postgres database has never imported anything, it copies every player, run and key stat from the old file in a single transaction and records that in a `meta` table, so the copy happens exactly once. The old file is left untouched as a backup (`server/src/db/importSqlite.js`).

## Configuration

Everything has a default, so no `.env` is needed. To change something, copy `.env.example` to `.env`.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `4000` | Express port (Railway sets this automatically) |
| `DATABASE_URL` | none | Postgres connection string (Neon in production). Unset: a local PGlite database is used |
| `PGLITE_DIR` | `server/data/pglite` | Where the local PGlite database keeps its data |
| `PG_POOL_MAX` | `10` | Connections kept open to Postgres |
| `DB_PATH` | `server/data/dead-keys.db` | The old SQLite file; if it exists, it is copied into Postgres once |
| `TRUST_PROXY` | 1 on Railway | Proxy hops in front of the server, for per-player rate limits |
| `GOOGLE_CLIENT_ID` | none | Google sign-in Client ID (public, not a secret). Unset: sign-in is off and everyone plays as a guest |
| `ADMIN_EMAIL` | none | Your Google email: signed in with it, you can remove any uploaded picture |
| `FAKE_GOOGLE_SIGNIN` | off | `1` shows a test sign-in button for local development. Ignored when `NODE_ENV=production` |

## Testing

```bash
npm test
```

The tests run against Postgres: an in-memory PGlite database by default, so nothing needs installing. To run them against a real Postgres server instead, set `TEST_DATABASE_URL` (each test file gets its own temporary schema). They cover:
- validation
- the level-clear rule
- merging key stats
- the leaderboard
- renaming a player
- resetting data
- upgrading an old SQLite file and copying it into Postgres exactly once
- the leaderboard ranking and per-player rate limits
- accounts: first sign-in keeps guest progress, a second device's guest progress is merged, unique callsigns, sessions and sign-out, pictures (type check, reports, owner removal), Google photos only when chosen, public profiles without emails or ids, the weekly and race-wins boards, badges and streaks
- multiplayer races with real Socket.io clients: creating and joining rooms, full rooms, starting, live progress, results and ranking, the host leaving, and a racer dropping out

## Known limitations

- The leaderboard trusts the browser, so scores could be faked. That's fine for a portfolio game; a public competitive version would need server-side run verification.
- A physical keyboard is required.

## Roadmap

- Daily streaks and a friends list
- A daily challenge with the same words for everyone
- Rhythm mode and a "blind" mode that hides what you type
- More environments and recorded sound packs

---

<div align="center">

Built by **[Krishna Para](https://github.com/Krishna-para)**: React · Node.js · Express · PostgreSQL · Socket.io · Docker

</div>
