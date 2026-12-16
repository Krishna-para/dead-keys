import { env } from './config/env.js';
import { describeDatabase, openDatabase } from './db/database.js';
import { importFromSqlite } from './db/importSqlite.js';
import { createApp } from './app.js';
import { attachRace } from './race/raceServer.js';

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

const app = createApp({ db, clientDist: env.clientDist, trustProxy: env.trustProxy });

const server = app.listen(env.port, () => {
  console.log(`Dead Keys server listening on http://localhost:${env.port} (${env.nodeEnv})`);
});
const race = attachRace(server); // multiplayer races (Socket.io) share the same port

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  race.close();
  server.close(async () => {
    await db.close().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
