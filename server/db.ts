// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:fs, node:path, node:sqlite.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

// Each entry runs once, in order; PRAGMA user_version records how far a database has got.
const MIGRATIONS: string[] = [
  `CREATE TABLE users (
     id            TEXT PRIMARY KEY,
     email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
     password_hash TEXT NOT NULL,
     created_at    TEXT NOT NULL
   ) STRICT;
   CREATE TABLE sessions (
     token_hash   TEXT PRIMARY KEY,
     user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     created_at   TEXT NOT NULL,
     expires_at   TEXT NOT NULL
   ) STRICT;
   CREATE INDEX sessions_user ON sessions(user_id);
   CREATE INDEX sessions_expiry ON sessions(expires_at);`,
  // 2: profile details and photo. The photo is a BLOB, so the whole account lives in one SQLite file.
  `CREATE TABLE profiles (
     user_id           TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
     display_name      TEXT NOT NULL DEFAULT '',
     bio               TEXT NOT NULL DEFAULT '',
     location          TEXT NOT NULL DEFAULT '',
     favorite_genres   TEXT NOT NULL DEFAULT '[]',
     accent            TEXT NOT NULL DEFAULT 'sunset',
     avatar            BLOB,
     avatar_type       TEXT,
     avatar_version    TEXT,
     updated_at        TEXT NOT NULL
   ) STRICT;`,
  // 3: the film catalog (imported from Wikidata) and cached TMDB details (posters, overviews).
  `CREATE TABLE films (
     id           TEXT PRIMARY KEY,               -- 'wd-Q25188' (Wikidata id, stable across re-imports)
     title        TEXT NOT NULL,
     sort_title   TEXT NOT NULL,                  -- folded, without a leading The/A/An
     search_text  TEXT NOT NULL,                  -- folded title + director
     year         INTEGER NOT NULL,
     runtime      INTEGER NOT NULL DEFAULT 0,     -- minutes, 0 = unknown
     director     TEXT NOT NULL DEFAULT '',
     genres       TEXT NOT NULL DEFAULT '[]',     -- JSON array of CineShelf genres
     tmdb_id      INTEGER,
     popularity   INTEGER NOT NULL DEFAULT 0      -- number of Wikipedia language editions
   ) STRICT;
   CREATE TABLE film_genres (
     genre    TEXT NOT NULL,
     film_id  TEXT NOT NULL REFERENCES films(id) ON DELETE CASCADE,
     PRIMARY KEY (genre, film_id)
   ) STRICT, WITHOUT ROWID;
   CREATE INDEX films_title ON films(sort_title, year);
   CREATE INDEX films_year ON films(year, popularity);
   CREATE INDEX films_popularity ON films(popularity, sort_title);
   CREATE INDEX films_runtime ON films(runtime, sort_title);
   CREATE INDEX films_tmdb ON films(tmdb_id);
   CREATE TABLE tmdb_cache (
     tmdb_id      INTEGER PRIMARY KEY,
     status       TEXT NOT NULL,                  -- 'ok' | 'not_found'
     poster_path  TEXT,
     overview     TEXT NOT NULL DEFAULT '',
     director     TEXT NOT NULL DEFAULT '',
     runtime      INTEGER NOT NULL DEFAULT 0,
     fetched_at   TEXT NOT NULL
   ) STRICT;
   CREATE TABLE catalog_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;`,
];

export interface ProfileRow {
  email: string;
  created_at: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  favorite_genres: string | null;
  accent: string | null;
  avatar_version: string | null;
}

/** Opens (creating if needed) the SQLite file and brings its schema up to date. ':memory:' for tests. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  return db;
}

/** All SQL lives here, always with bound parameters (never string-built), so no SQL injection. */
export function queries(db: DatabaseSync) {
  const insertUser = db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)');
  const userByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)');
  const sessionUser = db.prepare(
    `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  );
  const extendSession = db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?');
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const deleteExpired = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  const userById = db.prepare('SELECT * FROM users WHERE id = ?');
  const setPasswordHash = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
  const deleteOtherSessions = db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?');
  const deleteUserSessions = db.prepare('DELETE FROM sessions WHERE user_id = ?');
  // Sessions and the profile (photo included) go with the user: ON DELETE CASCADE.
  const deleteUserRow = db.prepare('DELETE FROM users WHERE id = ?');
  const profileRow = db.prepare(
    `SELECT u.email, u.created_at, p.display_name, p.bio, p.location, p.favorite_genres, p.accent, p.avatar_version
     FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`,
  );
  const upsertProfile = db.prepare(
    `INSERT INTO profiles (user_id, display_name, bio, location, favorite_genres, accent, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, bio = excluded.bio,
       location = excluded.location, favorite_genres = excluded.favorite_genres, accent = excluded.accent,
       updated_at = excluded.updated_at`,
  );
  const upsertAvatar = db.prepare(
    `INSERT INTO profiles (user_id, avatar, avatar_type, avatar_version, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET avatar = excluded.avatar, avatar_type = excluded.avatar_type,
       avatar_version = excluded.avatar_version, updated_at = excluded.updated_at`,
  );
  const clearAvatar = db.prepare(
    'UPDATE profiles SET avatar = NULL, avatar_type = NULL, avatar_version = NULL, updated_at = ? WHERE user_id = ?',
  );
  const avatarOf = db.prepare('SELECT avatar, avatar_type, avatar_version FROM profiles WHERE user_id = ? AND avatar IS NOT NULL');

  return {
    /** Returns false if the email is already registered. */
    createUser(id: string, email: string, passwordHash: string, now: Date): boolean {
      try {
        insertUser.run(id, email, passwordHash, now.toISOString());
        return true;
      } catch (e) {
        if (String((e as Error).message).includes('UNIQUE')) return false;
        throw e;
      }
    },
    findUserByEmail: (email: string) => userByEmail.get(email) as UserRow | undefined,
    createSession(tokenHash: string, userId: string, now: Date, expiresAt: Date) {
      insertSession.run(tokenHash, userId, now.toISOString(), expiresAt.toISOString());
    },
    findSessionUser: (tokenHash: string, now: Date) =>
      sessionUser.get(tokenHash, now.toISOString()) as { id: string; email: string } | undefined,
    extendSession: (tokenHash: string, expiresAt: Date) => void extendSession.run(expiresAt.toISOString(), tokenHash),
    deleteSession: (tokenHash: string) => void deleteSession.run(tokenHash),
    deleteExpiredSessions: (now: Date) => Number(deleteExpired.run(now.toISOString()).changes),
    findUserById: (id: string) => userById.get(id) as UserRow | undefined,
    /** New password; every other session is signed out. Returns how many sessions were ended. */
    changePassword(userId: string, passwordHash: string, keepTokenHash: string): number {
      db.exec('BEGIN');
      try {
        setPasswordHash.run(passwordHash, userId);
        const ended = Number(deleteOtherSessions.run(userId, keepTokenHash).changes);
        db.exec('COMMIT');
        return ended;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    deleteAllSessions: (userId: string) => Number(deleteUserSessions.run(userId).changes),
    deleteUser: (userId: string) => Number(deleteUserRow.run(userId).changes) > 0,
    findProfile: (userId: string) => profileRow.get(userId) as ProfileRow | undefined,
    saveProfile(
      userId: string,
      p: { displayName: string; bio: string; location: string; favoriteGenres: string[]; accent: string },
      now: Date,
    ) {
      upsertProfile.run(userId, p.displayName, p.bio, p.location, JSON.stringify(p.favoriteGenres), p.accent, now.toISOString());
    },
    saveAvatar: (userId: string, bytes: Uint8Array, type: string, version: string, now: Date) =>
      void upsertAvatar.run(userId, bytes, type, version, now.toISOString()),
    removeAvatar: (userId: string, now: Date) => void clearAvatar.run(now.toISOString(), userId),
    findAvatar: (userId: string) =>
      avatarOf.get(userId) as { avatar: Uint8Array; avatar_type: string; avatar_version: string } | undefined,
  };
}

export type Queries = ReturnType<typeof queries>;
