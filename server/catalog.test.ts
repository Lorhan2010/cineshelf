// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT); Node.js built-ins: node:http, node:net, node:sqlite.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { catalogQueries, type CatalogQueries, type ImportFilm } from './catalog.ts';
import { openDatabase, queries } from './db.ts';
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
