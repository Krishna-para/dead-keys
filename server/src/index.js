import { env } from './config/env.js';
import { describeDatabase, openDatabase } from './db/database.js';
import { importFromSqlite } from './db/importSqlite.js';
import { createApp } from './app.js';
import { attachRace } from './race/raceServer.js';
import { attachLive, raceFeedLine } from './live/liveServer.js';
import { readCookie } from './auth/session.js';

const where = env.databaseUrl ? { url: env.databaseUrl } : { dataDir: env.pgliteDir };
if (!env.databaseUrl && env.nodeEnv === 'production') {
  console.warn('DATABASE_URL is not set: using a local PGlite database. Set DATABASE_URL to use your Postgres (Neon) database.');
}

let db;
try {
  db = await openDatabase(where);
  console.log(`Database: ${describeDatabase(db, where)}`);
  await importFromSqlite(db, env.dbPath); // one time only: brings the old SQLite data across
} catch (err) {
  console.error('Could not open the database:', err.message);
  process.exit(1);
}

const app = createApp({
  db,
  clientDist: env.clientDist,
  trustProxy: env.trustProxy,
  auth: { googleClientId: env.googleClientId, adminEmail: env.adminEmail, fakeGoogle: env.fakeGoogle },
});
const { models, events } = app.locals;
if (!env.googleClientId) console.warn('GOOGLE_CLIENT_ID is not set: Google sign-in is turned off.');
if (env.fakeGoogle) console.warn('FAKE_GOOGLE_SIGNIN is on: anyone can sign in with a test account (local testing only).');

const server = app.listen(env.port, () => {
  console.log(`Dead Keys server listening on http://localhost:${env.port} (${env.nodeEnv})`);
});
// multiplayer races and live features (who's online, challenges, activity feed) share one Socket.io server on the same port
let live;
const race = attachRace(server, {
  onEvent: (kind, e) => (kind === 'race-results' ? saveRaceResults(e) : live?.pushFeed(raceFeedLine(kind, e))),
  authenticate: (cookieHeader) => models.sessions.find(readCookie(cookieHeader)),
  isAccountName: (name) => models.accounts.isAccountName(name),
});
live = attachLive({ race, db, events });

/** Saves the race for signed-in racers, then gives out any badges they earned. */
async function saveRaceResults({ settings, results }) {
  try {
    await models.races.record(
      results.map((r) => ({
        playerId: r.accountId, place: r.place, racers: r.racers, mode: settings.content, wpm: r.result.wpm, accuracy: r.result.accuracy,
      })),
    );
    for (const r of results) {
      const badges = await models.badges.award(r.accountId);
      if (badges.length) events.emit('badges', { playerId: r.accountId, badges });
    }
  } catch (err) {
    console.error('Could not save race results:', err.message);
  }
}

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  live.close();
  race.close();
  server.close(async () => {
    await db.close().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
