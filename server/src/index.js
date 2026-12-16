import { env } from './config/env.js';
import { openDb } from './config/db.js';
import { createApp } from './app.js';
import { attachRace } from './race/raceServer.js';

const db = openDb(env.dbPath);
const app = createApp({ db, clientDist: env.clientDist, trustProxy: env.trustProxy });

const server = app.listen(env.port, () => {
  console.log(`Dead Keys server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`Database: ${env.dbPath}`);
});
const race = attachRace(server); // multiplayer races (Socket.io) share the same port

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  race.close();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
