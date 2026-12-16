// The database tests use. By default: Postgres (PGlite) in memory, nothing to install.
// With TEST_DATABASE_URL set, tests run against a real Postgres server instead: each test file gets its own
// empty schema, so files running at the same time never see each other's data.
import pg from 'pg';
import { openDatabase } from '../src/db/database.js';

export async function testDatabase() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return openDatabase();
  const schema = `test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${schema}`);
  await admin.end();
  const u = new URL(url);
  u.searchParams.set('options', `-c search_path=${schema}`);
  const db = await openDatabase({ url: u.toString() });
  const close = db.close;
  db.close = async () => {
    await close();
    const c = new pg.Client({ connectionString: url });
    await c.connect();
    await c.query(`DROP SCHEMA ${schema} CASCADE`);
    await c.end();
  };
  return db;
}
