import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(here, '..', '..'); // <project>/server
const repoRoot = path.resolve(serverRoot, '..');   // <project>

// Reads <project>/.env if it exists (see .env.example)
dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  dbPath: process.env.DB_PATH || path.join(serverRoot, 'data', 'dead-keys.db'),
  clientDist: process.env.CLIENT_DIST || path.join(repoRoot, 'client', 'dist'),
};
