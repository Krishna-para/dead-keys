import { env } from './config/env.js';
import { openDb } from './config/db.js';
import { createApp } from './app.js';

const db = openDb(env.dbPath);
const app = createApp({ db, clientDist: env.clientDist });

const server = app.listen(env.port, () => {
  console.log(`Dead Keys server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`Database: ${env.dbPath}`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
