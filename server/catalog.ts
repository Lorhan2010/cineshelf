// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:sqlite.
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import { likeContains, searchTerms, searchText, sortTitle, tmdbImage, type CatalogQuery, type CatalogSort } from '../src/catalog/catalogLogic.ts';
import { GENRES } from '../src/data/types.ts';

/** A catalog film as the app receives it (matches the app's Movie type). */
export interface CatalogFilm {
  id: string;
  title: string;
  year: number;
  genres: string[];
  director: string;
  runtimeMinutes: number;
  overview: string;
  source: 'catalog';
  posterUrl: string | null;
  posterUrlLarge: string | null;
}

export interface ImportFilm {
  id: string;
  title: string;
  year: number;
  runtime: number;
  director: string;
  genres: string[];
  tmdbId: number | null;
  popularity: number;
}

export interface TmdbDetails {
  status: 'ok' | 'not_found';
  posterPath: string | null;
  overview: string;
  director: string;
  runtime: number;
}

/** Re-fetch TMDB details after this long (TMDB asks apps not to keep cached data indefinitely). */
export const TMDB_CACHE_DAYS = 180;

// Whitelisted ORDER BY clauses: the sort id picks one, nothing from the request reaches the SQL text.
const ORDER: Record<CatalogSort, string> = {
  popular: 'f.popularity DESC, f.sort_title',
  title: 'f.sort_title, f.year',
  title_desc: 'f.sort_title DESC, f.year DESC',
  year_desc: 'f.year DESC, f.popularity DESC',
  year_asc: 'f.year ASC, f.popularity DESC',
  runtime_desc: 'f.runtime DESC, f.sort_title',
  runtime_asc: '(f.runtime = 0), f.runtime ASC, f.sort_title', // unknown runtimes last
};

interface FilmRow {
  id: string;
  title: string;
  year: number;
  runtime: number;
  director: string;
  genres: string;
  tmdb_id: number | null;
  poster_path: string | null;
  tmdb_overview: string | null;
  tmdb_director: string | null;
  tmdb_runtime: number | null;
  fetched_at: string | null;
}

const SELECT = `SELECT f.id, f.title, f.year, f.runtime, f.director, f.genres, f.tmdb_id,
  c.poster_path, c.overview AS tmdb_overview, c.director AS tmdb_director, c.runtime AS tmdb_runtime, c.fetched_at
  FROM films f LEFT JOIN tmdb_cache c ON c.tmdb_id = f.tmdb_id`;

function toFilm(r: FilmRow): CatalogFilm {
  let genres: string[] = [];
  try {
    const parsed: unknown = JSON.parse(r.genres);
    if (Array.isArray(parsed)) genres = parsed.filter((g): g is string => typeof g === 'string' && (GENRES as readonly string[]).includes(g));
  } catch {
    // written only by importFilms; ignore corruption
  }
  return {
    id: r.id,
    title: r.title,
    year: r.year,
    genres,
    director: r.director || r.tmdb_director || '',
    runtimeMinutes: r.runtime || r.tmdb_runtime || 0,
    overview: r.tmdb_overview ?? '',
    source: 'catalog',
    posterUrl: tmdbImage(r.poster_path, 'w185'),
    posterUrlLarge: tmdbImage(r.poster_path, 'w500'),
  };
}

export function catalogQueries(db: DatabaseSync) {
  const cache = new Map<string, StatementSync>();
  const prepare = (sql: string) => {
    let st = cache.get(sql);
    if (!st) cache.set(sql, (st = db.prepare(sql)));
    return st;
  };

  const byId = db.prepare(`${SELECT} WHERE f.id = ?`);
  // Same title (ignoring case, accents, "The") within a year either way: release years differ by country.
  const byTitleYear = db.prepare(
    `${SELECT} WHERE f.sort_title = ? AND f.year BETWEEN ? AND ? ORDER BY ABS(f.year - ?), f.popularity DESC LIMIT 1`,
  );
  const tmdbIdOf = db.prepare('SELECT tmdb_id FROM films WHERE id = ?');
  const upsertTmdb = db.prepare(
    `INSERT INTO tmdb_cache (tmdb_id, status, poster_path, overview, director, runtime, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(tmdb_id) DO UPDATE SET status = excluded.status, poster_path = excluded.poster_path, overview = excluded.overview,
       director = excluded.director, runtime = excluded.runtime, fetched_at = excluded.fetched_at`,
  );
  const staleTmdb = db.prepare(
    `SELECT DISTINCT f.tmdb_id FROM films f LEFT JOIN tmdb_cache c ON c.tmdb_id = f.tmdb_id
     WHERE f.tmdb_id IS NOT NULL AND (c.tmdb_id IS NULL OR c.fetched_at < ?)
     ORDER BY f.popularity DESC LIMIT ?`,
  );
  const meta = db.prepare('SELECT key, value FROM catalog_meta');
  const setMeta = db.prepare('INSERT INTO catalog_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const counts = db.prepare(
    `SELECT COUNT(*) AS films, COUNT(c.poster_path) AS posters FROM films f LEFT JOIN tmdb_cache c ON c.tmdb_id = f.tmdb_id`,
  );

  return {
    list(q: CatalogQuery): { films: CatalogFilm[]; total: number; missingTmdb: number[] } {
      const where: string[] = [];
      const params: Array<string | number> = [];
      const terms = searchTerms(q.q);
      for (const term of terms) {
        where.push("f.search_text LIKE ? ESCAPE '\\'");
        params.push(likeContains(term));
      }
      if (q.genre) {
        where.push('f.id IN (SELECT film_id FROM film_genres WHERE genre = ?)');
        params.push(q.genre);
      }
      const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : '';
      // When searching by popularity, titles that start with what you typed come first.
      let order = ORDER[q.sort];
      const orderParams: string[] = [];
      if (terms.length && q.sort === 'popular') {
        order = `(f.sort_title LIKE ? ESCAPE '\\') DESC, ${order}`;
        orderParams.push(`${likeContains(terms.join(' ')).slice(1)}`); // "term%" (prefix match)
      }
      const rows = prepare(`${SELECT}${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`).all(
        ...params,
        ...orderParams,
        q.limit,
        q.offset,
      ) as unknown as FilmRow[];
      const { n } = prepare(`SELECT COUNT(*) AS n FROM films f${whereSql}`).get(...params) as { n: number };
      const missingTmdb = rows.filter(r => r.tmdb_id !== null && r.fetched_at === null).map(r => r.tmdb_id!) ;
      return { films: rows.map(toFilm), total: Number(n), missingTmdb };
    },

    get(id: string): { film: CatalogFilm; tmdbId: number | null; fetchedAt: string | null } | undefined {
      const row = byId.get(id) as FilmRow | undefined;
      return row ? { film: toFilm(row), tmdbId: row.tmdb_id, fetchedAt: row.fetched_at } : undefined;
    },

    tmdbIdOf: (id: string) => (tmdbIdOf.get(id) as { tmdb_id: number | null } | undefined)?.tmdb_id ?? null,

    /** The catalog film matching a title and year (for films the phone knows by another id). */
    match(title: string, year: number): { film: CatalogFilm; tmdbId: number | null; fetchedAt: string | null } | null {
      if (!title.trim() || !Number.isInteger(year)) return null;
      const row = byTitleYear.get(sortTitle(title), year - 1, year + 1, year) as FilmRow | undefined;
      return row ? { film: toFilm(row), tmdbId: row.tmdb_id, fetchedAt: row.fetched_at } : null;
    },

    saveTmdb(tmdbId: number, d: TmdbDetails, now: Date) {
      upsertTmdb.run(tmdbId, d.status, d.posterPath, d.overview, d.director, d.runtime, now.toISOString());
    },

    /** TMDB ids with no cached details, or details older than TMDB_CACHE_DAYS — most popular first. */
    staleTmdbIds(now: Date, limit: number): number[] {
      const cutoff = new Date(now.getTime() - TMDB_CACHE_DAYS * 86_400_000).toISOString();
      return (staleTmdb.all(cutoff, limit) as Array<{ tmdb_id: number }>).map(r => r.tmdb_id);
    },

    /** Replaces the whole catalog in one transaction (ids are Wikidata ids, so lists keep matching). */
    importFilms(films: readonly ImportFilm[], info: Record<string, string>) {
      const insertFilm = db.prepare(
        `INSERT INTO films (id, title, sort_title, search_text, year, runtime, director, genres, tmdb_id, popularity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      const insertGenre = db.prepare('INSERT OR IGNORE INTO film_genres (genre, film_id) VALUES (?, ?)');
      db.exec('BEGIN');
      try {
        db.exec('DELETE FROM film_genres; DELETE FROM films;');
        for (const f of films) {
          const genres = f.genres.filter(g => (GENRES as readonly string[]).includes(g));
          insertFilm.run(
            f.id,
            f.title,
            sortTitle(f.title),
            searchText(f.title, f.director),
            f.year,
            f.runtime,
            f.director,
            JSON.stringify(genres),
            f.tmdbId,
            f.popularity,
          );
          for (const g of genres) insertGenre.run(g, f.id);
        }
        for (const [k, v] of Object.entries(info)) setMeta.run(k, v);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },

    info(): { films: number; posters: number; meta: Record<string, string> } {
      const c = counts.get() as { films: number; posters: number };
      const m = Object.fromEntries((meta.all() as Array<{ key: string; value: string }>).map(r => [r.key, r.value]));
      return { films: Number(c.films), posters: Number(c.posters), meta: m };
    },
  };
}

export type CatalogQueries = ReturnType<typeof catalogQueries>;
