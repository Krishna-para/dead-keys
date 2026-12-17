// Signed-in players: linking a Google account, moving guest progress across, callsigns, pictures, badges and races.
import { randomBytes, randomUUID } from 'node:crypto';
import { BADGES, NINJA_COLORS } from '../../../shared/badges.js';
import { MODES } from '../../../shared/levels.js';
import { HttpError } from '../utils/httpError.js';

// ---------- callsigns ----------
const CALLSIGN = /^[A-Za-z0-9][A-Za-z0-9_-]{2,15}$/;
const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'deadkeys', 'dead-keys', 'dead_keys', 'system', 'support', 'guest', 'you'];

/** Cleans a callsign or throws a message the player can read. */
export function validateCallsign(raw) {
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (name.length < 3 || name.length > 16) throw new HttpError(400, 'Callsign must be 3 to 16 characters.');
  if (!CALLSIGN.test(name)) throw new HttpError(400, 'Use letters, numbers, "_" or "-" (no spaces), starting with a letter or number.');
  if (RESERVED.includes(name.toLowerCase())) throw new HttpError(400, 'That callsign is reserved. Try another.');
  return name;
}

/** What other players see as someone's picture. */
export function avatarOf(p) {
  const color = NINJA_COLORS[p.color] ? p.color : 'cyan';
  if (p.avatar === 'google' && p.googlePicture) return { kind: 'google', url: p.googlePicture, color };
  if (p.avatar === 'upload' && p.avatarAt && !p.avatarHidden) {
    return { kind: 'upload', url: `/api/avatars/${encodeURIComponent(p.name)}?v=${p.avatarAt}`, color };
  }
  return { kind: 'ninja', color };
}

// Columns used to show a signed-in player anywhere (join "avatars a" for the uploaded picture).
export const PUBLIC_COLUMNS = `p.name, p.avatar, p.color, p.google_picture AS "googlePicture",
  a.updated_at AS "avatarAt", a.hidden AS "avatarHidden"`;

const IMAGE_TYPES = [
  { mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  { mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] },
  { mime: 'image/webp', magic: [0x52, 0x49, 0x46, 0x46], at8: 'WEBP' },
];
/** The picture's real type from its first bytes (never trust the browser's label). */
export function imageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  const t = IMAGE_TYPES.find((x) => x.magic.every((b, i) => buf[i] === b) && (!x.at8 || buf.toString('ascii', 8, 12) === x.at8));
  return t?.mime || null;
}

export const REPORTS_TO_HIDE = 3;

export function accountModel(db) {
  async function freeName(q, wanted) {
    try {
      const name = validateCallsign(wanted);
      if (!(await q.one('SELECT 1 FROM players WHERE google_sub IS NOT NULL AND lower(name) = lower($1)', [name]))) return name;
    } catch {
      /* not a valid callsign: make one up below */
    }
    for (;;) {
      const name = `Ninja-${randomBytes(3).toString('hex').toUpperCase()}`;
      if (!(await q.one('SELECT 1 FROM players WHERE google_sub IS NOT NULL AND lower(name) = lower($1)', [name]))) return name;
    }
  }

  return {
    /**
     * Signs in with a checked Google account. guestId is the browser's guest player:
     *   first sign-in      -> the guest player becomes the account (all its progress stays)
     *   existing account   -> the guest's runs and key stats move into the account, then the guest is removed
     * Returns { id, isNew, moved } (moved = runs brought across).
     */
    signIn: ({ sub, email, picture }, guestId) =>
      db.transaction(async (tx) => {
        const account = await tx.one('SELECT id FROM players WHERE google_sub = $1', [sub]);
        const guest = guestId ? await tx.one('SELECT id, name FROM players WHERE id = $1 AND google_sub IS NULL', [guestId]) : null;
        const moved = guest ? (await tx.one('SELECT COUNT(*) AS n FROM runs WHERE player_id = $1', [guest.id])).n : 0;
        const now = Date.now();

        if (!account) {
          const name = await freeName(tx, guest?.name);
          if (guest) {
            await tx.query(
              `UPDATE players SET google_sub = $2, email = $3, google_picture = $4, signed_up_at = $5, name = $6, name_set = FALSE
               WHERE id = $1`,
              [guest.id, sub, email, picture, now, name],
            );
            return { id: guest.id, isNew: true, moved };
          }
          const id = randomUUID();
          await tx.query(
            `INSERT INTO players (id, name, created_at, google_sub, email, google_picture, signed_up_at)
             VALUES ($1, $2, $3, $4, $5, $6, $3)`,
            [id, name, now, sub, email, picture],
          );
          return { id, isNew: true, moved: 0 };
        }

        if (guest && guest.id !== account.id) {
          await tx.query('UPDATE runs SET player_id = $2 WHERE player_id = $1', [guest.id, account.id]);
          await tx.query(
            `INSERT INTO key_stats (player_id, key, attempts, errors, time_total, time_count)
             SELECT $2, key, attempts, errors, time_total, time_count FROM key_stats WHERE player_id = $1
             ON CONFLICT (player_id, key) DO UPDATE SET
               attempts   = key_stats.attempts   + EXCLUDED.attempts,
               errors     = key_stats.errors     + EXCLUDED.errors,
               time_total = key_stats.time_total + EXCLUDED.time_total,
               time_count = key_stats.time_count + EXCLUDED.time_count`,
            [guest.id, account.id],
          );
          await tx.query('DELETE FROM players WHERE id = $1', [guest.id]);
        }
        await tx.query('UPDATE players SET email = $2, google_picture = $3 WHERE id = $1', [account.id, email, picture]);
        return { id: account.id, isNew: false, moved };
      }),

    /** Is this callsign free? (Your own current callsign counts as free.) */
    async nameFree(name, exceptId = null) {
      const row = await db.one('SELECT id FROM players WHERE google_sub IS NOT NULL AND lower(name) = lower($1)', [name]);
      return !row || row.id === exceptId;
    },

    /** Changes callsign, ninja colour and/or picture choice. */
    async update(id, { name, color, avatar }) {
      if (name !== undefined) {
        const clean = validateCallsign(name);
        if (!(await this.nameFree(clean, id))) throw new HttpError(409, 'That callsign is taken. Try another.');
        try {
          await db.query('UPDATE players SET name = $2, name_set = TRUE WHERE id = $1', [id, clean]);
        } catch (err) {
          if (err.code === '23505') throw new HttpError(409, 'That callsign is taken. Try another.'); // taken a moment ago
          throw err;
        }
      }
      if (color !== undefined) {
        if (!NINJA_COLORS[color]) throw new HttpError(400, 'Unknown colour');
        await db.query('UPDATE players SET color = $2 WHERE id = $1', [id, color]);
      }
      if (avatar !== undefined) {
        if (!['ninja', 'google', 'upload'].includes(avatar)) throw new HttpError(400, 'Unknown picture choice');
        await db.query('UPDATE players SET avatar = $2 WHERE id = $1', [id, avatar]);
      }
    },

    // ---------- uploaded pictures ----------
    async setPicture(id, buf) {
      const mime = imageType(buf);
      if (!mime) throw new HttpError(400, 'Please choose a JPG, PNG or WebP picture.');
      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO avatars (player_id, image, mime, updated_at, hidden) VALUES ($1, $2, $3, $4, FALSE)
           ON CONFLICT (player_id) DO UPDATE SET image = EXCLUDED.image, mime = EXCLUDED.mime, updated_at = EXCLUDED.updated_at, hidden = FALSE`,
          [id, buf, mime, Date.now()],
        );
        await tx.query('DELETE FROM avatar_reports WHERE player_id = $1', [id]); // a new picture starts with no reports
        await tx.query("UPDATE players SET avatar = 'upload' WHERE id = $1", [id]);
      });
    },
    picture: (name) =>
      db.one(
        `SELECT a.image, a.mime FROM avatars a JOIN players p ON p.id = a.player_id
         WHERE p.google_sub IS NOT NULL AND lower(p.name) = lower($1) AND NOT a.hidden`,
        [name],
      ),
    async removePicture(id) {
      await db.query('DELETE FROM avatars WHERE player_id = $1', [id]);
      await db.query('DELETE FROM avatar_reports WHERE player_id = $1', [id]);
      await db.query("UPDATE players SET avatar = 'ninja' WHERE id = $1 AND avatar = 'upload'", [id]);
    },
    /** One report per player; the picture is hidden once REPORTS_TO_HIDE different players report it. */
    async report(id, reporterId) {
      await db.query(
        'INSERT INTO avatar_reports (player_id, reporter_id, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [id, reporterId, Date.now()],
      );
      const { n } = await db.one('SELECT COUNT(*) AS n FROM avatar_reports WHERE player_id = $1', [id]);
      if (n >= REPORTS_TO_HIDE) await db.query('UPDATE avatars SET hidden = TRUE WHERE player_id = $1', [id]);
      return { hidden: n >= REPORTS_TO_HIDE };
    },

    /** A signed-in player by callsign (any capitalisation), or undefined. */
    byName: (name) =>
      db.one(
        `SELECT p.id, p.signed_up_at AS "signedUpAt", ${PUBLIC_COLUMNS}
         FROM players p LEFT JOIN avatars a ON a.player_id = p.id
         WHERE p.google_sub IS NOT NULL AND lower(p.name) = lower($1)`,
        [name],
      ),
    isAccountName: async (name) => !!(await db.one('SELECT 1 FROM players WHERE google_sub IS NOT NULL AND lower(name) = lower($1)', [name])),
    reportedBy: async (id, reporterId) => !!(await db.one('SELECT 1 FROM avatar_reports WHERE player_id = $1 AND reporter_id = $2', [id, reporterId])),
  };
}

// ---------- badges ----------
export function badgeModel(db) {
  return {
    /** Everything the badge tests need, in one query. Days are counted in UTC. */
    summary: async (id) => ({
      modeCount: MODES.length,
      ...(await db.one(
        `SELECT
           (SELECT COUNT(*) FROM runs WHERE player_id = $1)                                                       AS runs,
           (SELECT COALESCE(MAX(wpm), 0) FROM runs WHERE player_id = $1 AND accuracy >= 90 AND correct >= 50)      AS "bestWpm",
           EXISTS (SELECT 1 FROM runs WHERE player_id = $1 AND accuracy >= 100 AND correct >= 100)                 AS perfect,
           (SELECT COALESCE(MAX(level), 0) FROM runs WHERE player_id = $1 AND cleared)                            AS "topLevel",
           (SELECT COUNT(DISTINCT mode) FROM runs WHERE player_id = $1 AND cleared AND level >= 4)                AS "modesAt4",
           (SELECT COUNT(*) FROM race_results WHERE player_id = $1)                                               AS races,
           (SELECT COUNT(*) FROM race_results WHERE player_id = $1 AND place = 1 AND racers >= 2)                AS "raceWins",
           (SELECT COALESCE(MAX(n), 0) FROM (
              SELECT COUNT(*) AS n FROM (
                SELECT d - CAST(ROW_NUMBER() OVER (ORDER BY d) AS INTEGER) AS grp
                FROM (SELECT DISTINCT CAST(to_timestamp(created_at / 1000.0) AT TIME ZONE 'UTC' AS DATE) AS d
                      FROM runs WHERE player_id = $1) days
              ) streaks GROUP BY grp
            ) s)                                                                                                AS "bestStreak"`,
        [id],
      )),
    }),

    list: (id) => db.query('SELECT badge AS id, earned_at AS "earnedAt" FROM badges WHERE player_id = $1 ORDER BY earned_at', [id]),

    /** Gives any badges the player has newly earned. Returns the new ones. */
    async award(id) {
      const [summary, have] = await Promise.all([this.summary(id), this.list(id)]);
      const owned = new Set(have.map((b) => b.id));
      const fresh = BADGES.filter((b) => !owned.has(b.id) && b.test(summary));
      if (!fresh.length) return [];
      await db.query(
        `INSERT INTO badges (player_id, badge, earned_at) SELECT $1, b, $3 FROM unnest($2::text[]) AS b
         ON CONFLICT DO NOTHING`,
        [id, fresh.map((b) => b.id), Date.now()],
      );
      return fresh.map(({ id: badgeId, name, icon, hint }) => ({ id: badgeId, name, icon, hint }));
    },
  };
}

// ---------- races ----------
export function raceModel(db) {
  return {
    /** results: [{ playerId, place, racers, mode, wpm, accuracy }] (signed-in racers only) */
    async record(results) {
      if (!results.length) return;
      await db.query(
        `INSERT INTO race_results (player_id, place, racers, mode, wpm, accuracy, created_at)
         SELECT u.p, u.pl, u.r, u.m, u.w, u.a, $7
         FROM unnest($1::text[], $2::int[], $3::int[], $4::text[], $5::float8[], $6::float8[]) AS u(p, pl, r, m, w, a)
         WHERE EXISTS (SELECT 1 FROM players WHERE id = u.p)`,
        [
          results.map((r) => r.playerId), results.map((r) => r.place), results.map((r) => r.racers),
          results.map((r) => r.mode), results.map((r) => r.wpm), results.map((r) => r.accuracy), Date.now(),
        ],
      );
    },
    stats: (id) =>
      db.one(
        `SELECT COUNT(*) AS races,
                COUNT(*) FILTER (WHERE place = 1 AND racers >= 2) AS wins,
                COALESCE(MAX(wpm), 0) AS "bestWpm"
         FROM race_results WHERE player_id = $1`,
        [id],
      ),
  };
}
