// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT); Node.js built-ins: node:http, node:net, node:sqlite.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { catalogQueries, type CatalogQueries, type ImportFilm } from './catalog.ts';
import { DatabaseSync as Db } from 'node:sqlite';
import { SCHEMA_VERSION, applyMigrations, openDatabase, queries } from './db.ts';
import { createTmdb } from './tmdb.ts';

const FILMS: ImportFilm[] = [
  { id: 'wd-Q25188', title: 'Inception', year: 2010, runtime: 148, director: '', genres: ['Action', 'Science Fiction'], tmdbId: 27205, popularity: 97 },
  { id: 'wd-Q83495', title: 'The Matrix', year: 1999, runtime: 136, director: 'Lana Wachowski, Lilly Wachowski', genres: ['Action', 'Science Fiction'], tmdbId: 603, popularity: 90 },
  { id: 'wd-Q184768', title: 'Amélie', year: 2001, runtime: 122, director: 'Jean-Pierre Jeunet', genres: ['Comedy', 'Romance'], tmdbId: 194, popularity: 60 },
  { id: 'wd-Q47703', title: 'The Godfather', year: 1972, runtime: 175, director: 'Francis Ford Coppola', genres: ['Crime', 'Drama'], tmdbId: 238, popularity: 95 },
  { id: 'wd-Q1', title: 'Matrix Revisited', year: 2001, runtime: 0, director: 'Josh Oreck', genres: ['Documentary'], tmdbId: null, popularity: 3 },
  { id: 'wd-Q2', title: '100% Wolf', year: 2020, runtime: 96, director: 'Alexs Stadermann', genres: ['Animation', 'Family'], tmdbId: 9999, popularity: 5 },
];

// Fake TMDB: known ids return a poster; 9999 is "not found"; counts calls.
let tmdbCalls: string[] = [];
const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input));
  tmdbCalls.push(url.pathname);
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-token');
  const id = Number(url.pathname.split('/').pop());
  if (id === 9999) return new Response('{}', { status: 404 });
  if (url.pathname.startsWith('/3/tv/')) {
    // TV 1434 (Family Guy) is still running; TV 5000 says "Returning Series" but last aired in 2023
    // (TMDB slow to mark it finished); every other TV id is a show that ended in 2013.
    const running = id === 1434 || id === 5000;
    return Response.json({
      poster_path: `/tv${id}.jpg`,
      overview: `TV overview ${id}`,
      number_of_seasons: 5,
      number_of_episodes: 62,
      episode_run_time: [47],
      created_by: [{ name: 'Vince Gilligan' }],
      networks: [{ name: 'AMC' }],
      status: running ? 'Returning Series' : 'Ended',
      last_air_date: id === 1434 ? '2026-05-10' : id === 5000 ? '2023-03-01' : '2013-09-29',
    });
  }
  return Response.json({
    poster_path: `/poster${id}.jpg`,
    overview: `Overview of ${id}`,
    runtime: 148,
    credits: { crew: [{ job: 'Director', name: 'Christopher Nolan' }, { job: 'Writer', name: 'Someone' }] },
  });
}) as typeof fetch;

let server: Server;
let db: DatabaseSync;
let catalog: CatalogQueries;
let base: string;
let token: string;

beforeEach(async () => {
  tmdbCalls = [];
  db = openDatabase(':memory:');
  catalog = catalogQueries(db);
  catalog.importFilms(FILMS, { imported_at: '2026-11-03T00:00:00Z', source: 'test' });
  const tmdb = createTmdb({ readToken: 'test-token', fetchImpl: fakeFetch });
  server = createServer(createApp(queries(db), { catalog, tmdb }));
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const res = await fetch(base + '/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'leo@example.com', password: 'popcorn42' }),
  });
  token = ((await res.json()) as { token: string }).token;
});

afterEach(async () => {
  await new Promise(r => server.close(r));
  db.close();
});

type Page = { films: Array<{ id: string; title: string; posterUrl: string | null; director: string }>; total: number; nextOffset: number | null };
const list = async (qs: string) => {
  const res = await fetch(`${base}/films?${qs}`, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.status).toBe(200);
  return (await res.json()) as Page;
};
const titles = async (qs: string) => (await list(qs)).films.map(f => f.title);

describe('GET /films', () => {
  it('needs a signed-in session', async () => {
    expect((await fetch(`${base}/films`)).status).toBe(401);
  });

  it('sorts by popularity, title (ignoring "The"), year and runtime', async () => {
    expect(await titles('')).toEqual(['Inception', 'The Godfather', 'The Matrix', 'Amélie', '100% Wolf', 'Matrix Revisited']);
    expect(await titles('sort=title')).toEqual(['100% Wolf', 'Amélie', 'The Godfather', 'Inception', 'The Matrix', 'Matrix Revisited']);
    expect(await titles('sort=title_desc')).toEqual(['Matrix Revisited', 'The Matrix', 'Inception', 'The Godfather', 'Amélie', '100% Wolf']);
    expect(await titles('sort=year_desc')).toEqual(['100% Wolf', 'Inception', 'Amélie', 'Matrix Revisited', 'The Matrix', 'The Godfather']);
    expect(await titles('sort=year_asc')).toEqual(['The Godfather', 'The Matrix', 'Amélie', 'Matrix Revisited', 'Inception', '100% Wolf']);
    expect((await titles('sort=runtime_asc')).at(-1)).toBe('Matrix Revisited'); // unknown runtime last
    expect((await titles('sort=runtime_desc'))[0]).toBe('The Godfather');
  });

  it('searches title and director, accent- and case-insensitive, prefix matches first', async () => {
    expect(await titles('q=AMELIE')).toEqual(['Amélie']);
    expect(await titles('q=coppola')).toEqual(['The Godfather']);
    expect(await titles('q=matrix')).toEqual(['The Matrix', 'Matrix Revisited']);
    expect(await titles('q=wachowski%20matrix')).toEqual(['The Matrix']); // every word must match
    expect(await titles('q=100%25')).toEqual(['100% Wolf']); // "%" is literal, not a wildcard
  });

  it('filters by genre and pages through results', async () => {
    expect(await titles('genre=Science%20Fiction&sort=title')).toEqual(['Inception', 'The Matrix']);
    const first = await list('limit=4');
    expect(first.total).toBe(6);
    expect(first.nextOffset).toBe(4);
    const second = await list('limit=4&offset=4');
    expect(second.films).toHaveLength(2);
    expect(second.nextOffset).toBeNull();
  });

  it('treats hostile parameters as plain values', async () => {
    expect(await titles("sort=title;DROP TABLE films&q=' OR 1=1 --")).toEqual([]);
    expect((await list('')).total).toBe(6); // table still there
    expect((await list('genre=Nope')).total).toBe(6); // unknown genre = no filter
  });

  it('fetches missing posters in the background and serves them next time', async () => {
    const first = await list('sort=title');
    expect(first.films.every(f => f.posterUrl === null)).toBe(true);
    await new Promise(r => setTimeout(r, 50));
    expect(new Set(tmdbCalls).size).toBe(5); // every film with a TMDB id, once
    const again = await list('sort=title');
    const inception = again.films.find(f => f.title === 'Inception')!;
    expect(inception.posterUrl).toBe('https://image.tmdb.org/t/p/w185/poster27205.jpg');
    expect(inception.director).toBe('Christopher Nolan'); // filled from TMDB where Wikidata had none
    expect(again.films.find(f => f.title === '100% Wolf')!.posterUrl).toBeNull(); // TMDB 404 → letter tile
    await list('sort=title');
    expect(tmdbCalls).toHaveLength(5); // cached: no new TMDB calls
  });
});

describe('GET /films/:id and /catalog', () => {
  it('returns one film with large poster and overview, fetched on demand', async () => {
    const res = await fetch(`${base}/films/wd-Q83495`, { headers: { Authorization: `Bearer ${token}` } });
    const { film } = (await res.json()) as { film: { title: string; posterUrlLarge: string; overview: string; source: string } };
    expect(film).toMatchObject({ title: 'The Matrix', posterUrlLarge: 'https://image.tmdb.org/t/p/w500/poster603.jpg', overview: 'Overview of 603', source: 'catalog' });
    expect((await fetch(`${base}/films/wd-Q999999`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(404);
    // An encoded "../" reaches the server as-is and must not match anything.
    expect((await fetch(`${base}/films/%2E%2E%2Fprofile`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(404);
  });

  it('matches films the phone knows by title and year', async () => {
    const res = await fetch(`${base}/films/match`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ films: [{ title: 'Matrix', year: 1999 }, { title: 'THE GODFATHER', year: 1973 }, { title: 'Inception', year: 1990 }, { title: 42 }] }),
    });
    const { matches } = (await res.json()) as { matches: Array<{ id: string } | null> };
    expect(matches.map(m => m?.id ?? null)).toEqual(['wd-Q83495', 'wd-Q47703', null, null]); // ±1 year allowed, not more
  });

  it('reports catalog size and credits', async () => {
    const res = await fetch(`${base}/catalog`, { headers: { Authorization: `Bearer ${token}` } });
    const info = (await res.json()) as { films: number; credits: string[] };
    expect(info.films).toBe(6);
    expect(info.credits.join(' ')).toMatch(/Wikidata.*TMDB/);
  });

  it('re-import replaces the catalog atomically', () => {
    catalog.importFilms(FILMS.slice(0, 2), { imported_at: 'x' });
    expect(catalog.info().films).toBe(2);
    expect(() => catalog.importFilms([FILMS[0]!, FILMS[0]!], {})).toThrow(); // duplicate id → rolled back
    expect(catalog.info().films).toBe(2);
  });
});

const SERIES: ImportFilm[] = [
  // tmdb 603 on purpose: The Matrix is MOVIE 603 — TV 603 is a different title at TMDB.
  { id: 'wd-Q1079', title: 'Breaking Bad', year: 2008, runtime: 0, director: '', genres: ['Crime', 'Drama'], tmdbId: 603, popularity: 80, endYear: null, seasons: 0, episodes: 0, network: '' },
  { id: 'wd-Q23572', title: 'Game of Thrones', year: 2011, runtime: 57, director: 'David Benioff', genres: ['Drama', 'Fantasy'], tmdbId: 1399, popularity: 99, endYear: 2019, seasons: 8, episodes: 73, network: 'HBO' },
  { id: 'wd-Q79784', title: 'Friends', year: 1994, runtime: 22, director: 'David Crane', genres: ['Comedy'], tmdbId: 1668, popularity: 90, endYear: 2004, seasons: 10, episodes: 236, network: 'NBC' },
];

describe('TV series', () => {
  beforeEach(() => catalog.importFilms(SERIES, { series_imported_at: 'x' }, 'series'));

  it('keeps films and series apart', async () => {
    expect((await list('')).total).toBe(6); // films only, as before
    const series = await list('kind=series');
    expect(series.total).toBe(3);
    expect(series.films.map(f => f.title)).toEqual(['Game of Thrones', 'Friends', 'Breaking Bad']);
    expect(await titles('kind=series&q=friends')).toEqual(['Friends']);
    expect(await titles('q=friends')).toEqual([]); // not among films
  });

  it('sorts series by number of seasons and reads series fields', async () => {
    expect(await titles('kind=series&sort=seasons_desc')).toEqual(['Friends', 'Game of Thrones', 'Breaking Bad']);
    const got = (await list('kind=series&q=thrones')).films[0] as unknown as Record<string, unknown>;
    expect(got).toMatchObject({ kind: 'series', year: 2011, endYear: 2019, seasons: 8, episodes: 73, network: 'HBO', seriesStatus: 'ended' });
  });

  it('asks TMDB for TV details, and never mixes them up with a film that has the same TMDB number', async () => {
    const res = await fetch(`${base}/films/wd-Q1079`, { headers: { Authorization: `Bearer ${token}` } });
    const { film } = (await res.json()) as { film: Record<string, unknown> };
    expect(tmdbCalls).toContain('/3/tv/603');
    expect(film).toMatchObject({
      kind: 'series',
      posterUrlLarge: 'https://image.tmdb.org/t/p/w500/tv603.jpg',
      seasons: 5,
      episodes: 62,
      runtimeMinutes: 47,
      network: 'AMC',
      director: 'Vince Gilligan',
      endYear: 2013,
      seriesStatus: 'ended',
    });
    // The Matrix (MOVIE 603) still gets its own poster.
    const matrix = await fetch(`${base}/films/wd-Q83495`, { headers: { Authorization: `Bearer ${token}` } });
    expect(((await matrix.json()) as { film: { posterUrl: string } }).film.posterUrl).toBe('https://image.tmdb.org/t/p/w185/poster603.jpg');
    expect(db.prepare("SELECT media, tmdb_id FROM tmdb_cache WHERE tmdb_id = 603 ORDER BY media").all()).toEqual([
      { media: 'movie', tmdb_id: 603 },
      { media: 'tv', tmdb_id: 603 },
    ]);
  });

  it('re-importing one kind leaves the other alone', () => {
    catalog.importFilms(FILMS.slice(0, 2), {}, 'film');
    expect(catalog.info()).toMatchObject({ films: 2, series: 3 });
    catalog.importFilms(SERIES.slice(0, 1), {}, 'series');
    expect(catalog.info()).toMatchObject({ films: 2, series: 1 });
  });

  it('trusts TMDB on whether a show is still running, over an old Wikidata end date', async () => {
    const familyGuy = { ...SERIES[0]!, id: 'wd-Q5930', title: 'Family Guy', year: 1999, endYear: 2002, tmdbId: 1434 }; // cancelled 2002, revived 2005
    catalog.importFilms([...SERIES, familyGuy], {}, 'series');
    expect((await list('kind=series&q=family')).films[0]).toMatchObject({ endYear: 2002, seriesStatus: 'ended' }); // before TMDB is asked
    const res = await fetch(`${base}/films/wd-Q5930`, { headers: { Authorization: `Bearer ${token}` } });
    expect(((await res.json()) as { film: unknown }).film).toMatchObject({ endYear: null, seriesStatus: 'ongoing' });
  });

  it('keeps a finished show finished when TMDB still calls it "Returning Series" but nothing new has aired', async () => {
    const quiet = { ...SERIES[0]!, id: 'wd-Q100', title: 'Quiet Show', year: 2021, endYear: 2023, tmdbId: 5000 };
    catalog.importFilms([...SERIES, quiet], {}, 'series');
    const res = await fetch(`${base}/films/wd-Q100`, { headers: { Authorization: `Bearer ${token}` } });
    expect(((await res.json()) as { film: unknown }).film).toMatchObject({ endYear: 2023, seriesStatus: 'ended' });
  });

  it('fetches TV details again once if they were cached before the last-air-year column existed', () => {
    catalog.saveTmdb('tv', 1399, { status: 'ok', posterPath: '/got.jpg', overview: '', director: '', runtime: 57, lastAirYear: 2019 }, new Date());
    catalog.saveTmdb('tv', 1668, { status: 'ok', posterPath: '/f.jpg', overview: '', director: '', runtime: 22, lastAirYear: 2004 }, new Date());
    db.prepare("UPDATE tmdb_cache SET last_air_year = NULL WHERE media = 'tv' AND tmdb_id = 1668").run(); // as if cached by an older version
    const stale = catalog.staleTmdb(new Date(), 100).filter(r => r.media === 'tv');
    expect(stale.map(r => r.tmdbId).sort()).toEqual([1668, 603]); // Breaking Bad never fetched, Friends re-fetched, GoT fresh
  });

  it('never imports a title as both a film and a series', () => {
    // The Matrix is already a film; a series import that also lists it (Wikidata gave it a TMDB TV id) skips it.
    expect(catalog.importFilms([...SERIES, { ...SERIES[0]!, id: 'wd-Q83495', title: 'The Matrix' }], {}, 'series')).toEqual({ saved: 3, skipped: 1 });
    expect(catalog.ids('film').has('wd-Q83495')).toBe(true);
    expect(catalog.ids('series').has('wd-Q83495')).toBe(false);
    // And the other way round: a film import never turns Breaking Bad into a film.
    expect(catalog.importFilms([...FILMS, { ...FILMS[0]!, id: 'wd-Q1079', title: 'Breaking Bad' }], {}, 'film')).toEqual({ saved: FILMS.length, skipped: 1 });
    expect(catalog.ids('series').has('wd-Q1079')).toBe(true);
  });

  it('title matching for built-in films never picks a series', async () => {
    const res = await fetch(`${base}/films/match`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ films: [{ title: 'Friends', year: 1994 }] }),
    });
    expect(((await res.json()) as { matches: unknown[] }).matches).toEqual([null]);
  });
});

describe('schema migrations', () => {
  it('upgrades an existing v3 database to v4 without losing cached film posters', () => {
    const old = new Db(':memory:');
    applyMigrations(old, 3);
    old.prepare("INSERT INTO tmdb_cache (tmdb_id, status, poster_path, fetched_at) VALUES (603, 'ok', '/m.jpg', '2026-11-03T00:00:00Z')").run();
    old.prepare("INSERT INTO films (id, title, sort_title, search_text, year) VALUES ('wd-Q83495', 'The Matrix', 'matrix', 'the matrix', 1999)").run();
    applyMigrations(old);
    expect(old.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_VERSION });
    expect(old.prepare('SELECT media, tmdb_id, poster_path FROM tmdb_cache').all()).toEqual([{ media: 'movie', tmdb_id: 603, poster_path: '/m.jpg' }]);
    expect(old.prepare('SELECT kind, seasons FROM films').all()).toEqual([{ kind: 'film', seasons: 0 }]);
    old.close();
  });
});
