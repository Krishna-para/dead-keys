import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '..', '..'); // <project>/server
const repoRoot = path.resolve(serverRoot, '..');   // <project>

// Reads <project>/.env if it exists (see .env.example)
dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

// Behind a proxy (Railway, Render, nginx) every request arrives from the proxy's address. "trust proxy" makes Express
// read the player's real address from X-Forwarded-For instead, so rate limits apply per player, not to everyone at once.
// TRUST_PROXY: a number of proxy hops, "true" or "false". Default: 1 hop when running on Railway, none elsewhere.
function trustProxy(v) {
  if (v === undefined || v === '') return Object.keys(process.env).some((k) => k.startsWith('RAILWAY_')) ? 1 : false;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return Number.isFinite(Number(v)) ? Number(v) : v;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  // Postgres connection address (Neon in production). Without it, a local PGlite database in pgliteDir is used.
  databaseUrl: process.env.DATABASE_URL || '',
  pgliteDir: process.env.PGLITE_DIR || path.join(serverRoot, 'data', 'pglite'),
  // The old SQLite file. If it exists, its data is copied into Postgres once (see db/importSqlite.js).
  dbPath: process.env.DB_PATH || path.join(serverRoot, 'data', 'dead-keys.db'),
  clientDist: process.env.CLIENT_DIST || path.join(repoRoot, 'client', 'dist'),
  trustProxy: trustProxy(process.env.TRUST_PROXY),
  // Google sign-in: the "Client ID" from Google Cloud (not a secret). Without it, sign-in is turned off.
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  // The owner's Google email: signed in with it, you can remove any uploaded profile picture.
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  // For local testing without Google: FAKE_GOOGLE_SIGNIN=1 shows a test sign-in button. Never works in production.
  fakeGoogle: process.env.FAKE_GOOGLE_SIGNIN === '1' && process.env.NODE_ENV !== 'production',
};
