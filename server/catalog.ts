// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:sqlite.
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import {
  likeContains,
  searchTerms,
  searchText,
  sortTitle,
  tmdbImage,
  tmdbMedia,
  type CatalogKind,
  type CatalogQuery,
  type CatalogSort,
  seriesRun,
} from '../src/catalog/catalogLogic.ts';
import { GENRES } from '../src/data/types.ts';

export type TmdbMediaType = 'movie' | 'tv';

/** A catalog title (film or TV series) as the app receives it (matches the app's Movie type). */
export interface CatalogFilm {
  id: string;
  kind: CatalogKind;
  title: string;
  year: number;
  genres: string[];
  /** Films: director(s). Series: creator(s). */
  director: string;
  /** Films: running time. Series: length of one episode. */
  runtimeMinutes: number;
  overview: string;
  source: 'catalog';
  posterUrl: string | null;
  posterUrlLarge: string | null;
  // Series only (null/0/'' for films):
  endYear: number | null;
  seasons: number;
  episodes: number;
  network: string;
  seriesStatus: 'ended' | 'ongoing' | '';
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
  endYear?: number | null;
  seasons?: number;
  episodes?: number;
  network?: string;
}

export interface TmdbDetails {
  status: 'ok' | 'not_found';
  posterPath: string | null;
  overview: string;
  director: string;
  runtime: number;
  // TV only:
  seasons?: number;
  episodes?: number;
  network?: string;
  seriesStatus?: 'ended' | 'ongoing' | '';
  endYear?: number | null;
  /** Year of the latest episode TMDB knows about (0 = unknown). */
  lastAirYear?: number;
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
  seasons_desc: 'MAX(f.seasons, COALESCE(c.seasons, 0)) DESC, f.popularity DESC',
};

interface FilmRow {
  id: string;
  kind: string;
  title: string;
  year: number;
  runtime: number;
  director: string;
  genres: string;
  tmdb_id: number | null;
  end_year: number | null;
  seasons: number;
  episodes: number;
  network: string;
  poster_path: string | null;
  tmdb_overview: string | null;
  tmdb_director: string | null;
  tmdb_runtime: number | null;
  tmdb_seasons: number | null;
  tmdb_episodes: number | null;
  tmdb_network: string | null;
  tmdb_series_status: string | null;
  tmdb_end_year: number | null;
  tmdb_last_air_year: number | null;
  fetched_at: string | null;
}

// Films join TMDB's movie cache, series its TV cache (separate id spaces at TMDB).
const SELECT = `SELECT f.id, f.kind, f.title, f.year, f.runtime, f.director, f.genres, f.tmdb_id,
  f.end_year, f.seasons, f.episodes, f.network,
  c.poster_path, c.overview AS tmdb_overview, c.director AS tmdb_director, c.runtime AS tmdb_runtime,
  c.seasons AS tmdb_seasons, c.episodes AS tmdb_episodes, c.network AS tmdb_network,
  c.series_status AS tmdb_series_status, c.end_year AS tmdb_end_year, c.last_air_year AS tmdb_last_air_year, c.fetched_at
  FROM films f LEFT JOIN tmdb_cache c
    ON c.media = (CASE f.kind WHEN 'series' THEN 'tv' ELSE 'movie' END) AND c.tmdb_id = f.tmdb_id`;

function toFilm(r: FilmRow): CatalogFilm {
  let genres: string[] = [];
  try {
    const parsed: unknown = JSON.parse(r.genres);
    if (Array.isArray(parsed)) genres = parsed.filter((g): g is string => typeof g === 'string' && (GENRES as readonly string[]).includes(g));
  } catch {
    // written only by importFilms; ignore corruption
  }
  const series = r.kind === 'series';
  // Ended or still running: see seriesRun() for how Wikidata and TMDB are weighed against each other.
  const run = seriesRun({
    wikidataEnd: r.end_year,
    tmdbStatus: r.tmdb_series_status ?? '',
    tmdbLastAired: r.tmdb_last_air_year ?? r.tmdb_end_year ?? 0,
  });
  return {
    id: r.id,
    kind: series ? 'series' : 'film',
    title: r.title,
    year: r.year,
    genres,
    director: r.director || r.tmdb_director || '',
    runtimeMinutes: r.runtime || r.tmdb_runtime || 0,
    overview: r.tmdb_overview ?? '',
    source: 'catalog',
    posterUrl: tmdbImage(r.poster_path, 'w185'),
    posterUrlLarge: tmdbImage(r.poster_path, 'w500'),
    endYear: series ? run.endYear : null,
    seasons: series ? Math.max(r.seasons || 0, r.tmdb_seasons || 0) : 0,
    episodes: series ? Math.max(r.episodes || 0, r.tmdb_episodes || 0) : 0,
    network: series ? r.network || r.tmdb_network || '' : '',
    seriesStatus: series ? run.seriesStatus : '',
  };
}

export interface TmdbRef {
  media: TmdbMediaType;
  tmdbId: number;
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
    `${SELECT} WHERE f.kind = 'film' AND f.sort_title = ? AND f.year BETWEEN ? AND ? ORDER BY ABS(f.year - ?), f.popularity DESC LIMIT 1`,
  );
  const upsertTmdb = db.prepare(
    `INSERT INTO tmdb_cache (media, tmdb_id, status, poster_path, overview, director, runtime, seasons, episodes, network, series_status, end_year, last_air_year, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(media, tmdb_id) DO UPDATE SET status = excluded.status, poster_path = excluded.poster_path,
       overview = excluded.overview, director = excluded.director, runtime = excluded.runtime, seasons = excluded.seasons,
       episodes = excluded.episodes, network = excluded.network, series_status = excluded.series_status,
       end_year = excluded.end_year, last_air_year = excluded.last_air_year, fetched_at = excluded.fetched_at`,
  );
  // The alias must not be "media": GROUP BY would take tmdb_cache's media column (NULL for titles never
  // fetched) instead, and a film and a series sharing a TMDB number would collapse into one lookup.
  const staleTmdb = db.prepare(
    `SELECT (CASE f.kind WHEN 'series' THEN 'tv' ELSE 'movie' END) AS media_type, f.tmdb_id, MAX(f.popularity) AS pop
     FROM films f LEFT JOIN tmdb_cache c
       ON c.media = (CASE f.kind WHEN 'series' THEN 'tv' ELSE 'movie' END) AND c.tmdb_id = f.tmdb_id
     WHERE f.tmdb_id IS NOT NULL AND (c.tmdb_id IS NULL OR c.fetched_at < ?
       -- TV details cached before last_air_year existed (migration 5) are fetched once more.
       OR (c.media = 'tv' AND c.status = 'ok' AND c.last_air_year IS NULL))
     GROUP BY media_type, f.tmdb_id ORDER BY pop DESC LIMIT ?`,
  );
  const meta = db.prepare('SELECT key, value FROM catalog_meta');
  const setMeta = db.prepare('INSERT INTO catalog_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  const counts = db.prepare(
    `SELECT f.kind AS kind, COUNT(*) AS n, COUNT(c.poster_path) AS posters FROM films f LEFT JOIN tmdb_cache c
       ON c.media = (CASE f.kind WHEN 'series' THEN 'tv' ELSE 'movie' END) AND c.tmdb_id = f.tmdb_id
     GROUP BY f.kind`,
  );

  const ref = (row: FilmRow): TmdbRef | null =>
    row.tmdb_id === null ? null : { media: tmdbMedia(row.kind === 'series' ? 'series' : 'film'), tmdbId: row.tmdb_id };

  return {
    list(q: CatalogQuery): { films: CatalogFilm[]; total: number; missingTmdb: TmdbRef[] } {
      const where: string[] = ['f.kind = ?'];
      const params: Array<string | number> = [q.kind];
      const terms = searchTerms(q.q);
      for (const term of terms) {
        where.push("f.search_text LIKE ? ESCAPE '\\'");
        params.push(likeContains(term));
      }
      if (q.genre) {
        where.push('f.id IN (SELECT film_id FROM film_genres WHERE genre = ?)');
        params.push(q.genre);
      }
      const whereSql = ` WHERE ${where.join(' AND ')}`;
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
      const missingTmdb = rows.filter(r => r.fetched_at === null).flatMap(r => ref(r) ?? []);
      return { films: rows.map(toFilm), total: Number(n), missingTmdb };
    },

    get(id: string): { film: CatalogFilm; tmdb: TmdbRef | null; fetchedAt: string | null } | undefined {
      const row = byId.get(id) as FilmRow | undefined;
      return row ? { film: toFilm(row), tmdb: ref(row), fetchedAt: row.fetched_at } : undefined;
    },

    /** The catalog film matching a title and year (for films the phone knows by another id). Films only. */
    match(title: string, year: number): { film: CatalogFilm; tmdb: TmdbRef | null; fetchedAt: string | null } | null {
      if (!title.trim() || !Number.isInteger(year)) return null;
      const row = byTitleYear.get(sortTitle(title), year - 1, year + 1, year) as FilmRow | undefined;
      return row ? { film: toFilm(row), tmdb: ref(row), fetchedAt: row.fetched_at } : null;
    },

    saveTmdb(media: TmdbMediaType, tmdbId: number, d: TmdbDetails, now: Date) {
      upsertTmdb.run(
        media,
        tmdbId,
        d.status,
        d.posterPath,
        d.overview,
        d.director,
        d.runtime,
        d.seasons ?? 0,
        d.episodes ?? 0,
        d.network ?? '',
        d.seriesStatus ?? '',
        d.endYear ?? null,
        media === 'tv' ? (d.lastAirYear ?? 0) : null,
        now.toISOString(),
      );
    },

    /** Titles with no cached TMDB details, or details older than TMDB_CACHE_DAYS (or missing a newer field) — most popular first. */
    staleTmdb(now: Date, limit: number): TmdbRef[] {
      const cutoff = new Date(now.getTime() - TMDB_CACHE_DAYS * 86_400_000).toISOString();
      return (staleTmdb.all(cutoff, limit) as Array<{ media_type: TmdbMediaType; tmdb_id: number }>).map(r => ({ media: r.media_type, tmdbId: r.tmdb_id }));
    },

    /**
     * Replaces all titles of one kind in one transaction; the other kind is untouched.
     * Ids are Wikidata ids, so lists on phones keep matching after a re-import.
     * A title is a film or a series, never both: an id already imported as the other kind (a TV film
     * that Wikidata also gives a TMDB TV id, say) keeps that kind and is skipped here.
     * Returns how many were saved and skipped.
     */
    importFilms(films: readonly ImportFilm[], info: Record<string, string>, kind: CatalogKind = 'film'): { saved: number; skipped: number } {
      const insertFilm = db.prepare(
        `INSERT INTO films (id, kind, title, sort_title, search_text, year, runtime, director, genres, tmdb_id, popularity, end_year, seasons, episodes, network)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      const insertGenre = db.prepare('INSERT OR IGNORE INTO film_genres (genre, film_id) VALUES (?, ?)');
      const otherKind = db.prepare('SELECT 1 AS taken FROM films WHERE id = ? AND kind <> ?');
      let saved = 0;
      let skipped = 0;
      db.exec('BEGIN');
      try {
        prepare('DELETE FROM film_genres WHERE film_id IN (SELECT id FROM films WHERE kind = ?)').run(kind);
        prepare('DELETE FROM films WHERE kind = ?').run(kind);
        for (const f of films) {
          if (otherKind.get(f.id, kind)) {
            skipped++;
            continue;
          }
          saved++;
          const genres = f.genres.filter(g => (GENRES as readonly string[]).includes(g));
          insertFilm.run(
            f.id,
            kind,
            f.title,
            sortTitle(f.title),
            searchText(f.title, f.director),
            f.year,
            f.runtime,
            f.director,
            JSON.stringify(genres),
            f.tmdbId,
            f.popularity,
            f.endYear ?? null,
            f.seasons ?? 0,
            f.episodes ?? 0,
            (f.network ?? '').slice(0, 120),
          );
          for (const g of genres) insertGenre.run(g, f.id);
        }
        for (const [k, v] of Object.entries(info)) setMeta.run(k, v);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return { saved, skipped };
    },

    /** Ids of every title of one kind (the importers use it so a title is never both a film and a series). */
    ids(kind: CatalogKind): Set<string> {
      return new Set((prepare('SELECT id FROM films WHERE kind = ?').all(kind) as Array<{ id: string }>).map(r => r.id));
    },

    info(): { films: number; series: number; posters: number; meta: Record<string, string> } {
      const rows = counts.all() as Array<{ kind: string; n: number; posters: number }>;
      const of = (k: string) => rows.find(r => r.kind === k);
      const m = Object.fromEntries((meta.all() as Array<{ key: string; value: string }>).map(r => [r.key, r.value]));
      return {
        films: Number(of('film')?.n ?? 0),
        series: Number(of('series')?.n ?? 0),
        posters: rows.reduce((s, r) => s + Number(r.posters), 0),
        meta: m,
      };
    },
  };
}

export type CatalogQueries = ReturnType<typeof catalogQueries>;
