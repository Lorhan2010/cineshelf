// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { SEED_MOVIES } from '../data/seedMovies';
import { GENRES } from '../data/types';
import {
  EMPTY_STATE,
  addCustomMovie,
  addFilmToList,
  computeStats as stats,
  filterByKind,
  findLocalMatch,
  watchMinutes,
  migrateCollectionState,
  refreshCatalogMovie,
  sortListed,
  allMovies,
  computeStats,
  deleteCustomMovie,
  genreBreakdown,
  listByStatus,
  removeEntry,
  searchMovies,
  setNotes,
  setRating,
  setStatus,
  toggleStatus,
} from './collectionLogic';

const t0 = new Date('2026-11-01T10:00:00Z');
const t1 = new Date('2026-11-02T10:00:00Z');
const t2 = new Date('2026-11-03T10:00:00Z');

describe('seed database', () => {
  it('has 30 movies with unique ids and known genres', () => {
    expect(SEED_MOVIES).toHaveLength(30);
    expect(new Set(SEED_MOVIES.map(m => m.id)).size).toBe(30);
    for (const m of SEED_MOVIES) {
      expect(m.genres.length).toBeGreaterThan(0);
      for (const g of m.genres) expect(GENRES).toContain(g);
      expect(m.runtimeMinutes).toBeGreaterThan(0);
    }
  });
});

describe('lists', () => {
  it('adds to To-Watch, then moves to Watched keeping addedAt', () => {
    let s = setStatus(EMPTY_STATE, 'seed-001', 'towatch', t0);
    s = setStatus(s, 'seed-001', 'watched', t1);
    expect(s.entries['seed-001']).toMatchObject({ status: 'watched', addedAt: t0.toISOString(), watchedAt: t1.toISOString() });
  });

  it('toggle flips between lists and clears the rating when moved back', () => {
    let s = setStatus(EMPTY_STATE, 'seed-002', 'watched', t0);
    s = setRating(s, 'seed-002', 4);
    s = toggleStatus(s, 'seed-002', t1);
    expect(s.entries['seed-002']).toMatchObject({ status: 'towatch', rating: undefined, watchedAt: undefined });
  });

  it('orders Watched newest first and To-Watch oldest first', () => {
    let s = setStatus(EMPTY_STATE, 'seed-001', 'towatch', t0);
    s = setStatus(s, 'seed-002', 'towatch', t1);
    s = setStatus(s, 'seed-003', 'watched', t0);
    s = setStatus(s, 'seed-004', 'watched', t2);
    expect(listByStatus(SEED_MOVIES, s, 'towatch').map(r => r.movie.id)).toEqual(['seed-001', 'seed-002']);
    expect(listByStatus(SEED_MOVIES, s, 'watched').map(r => r.movie.id)).toEqual(['seed-004', 'seed-003']);
  });

  it('removes entries and ignores unknown ids', () => {
    const s = setStatus(EMPTY_STATE, 'seed-001', 'towatch', t0);
    expect(removeEntry(s, 'seed-001').entries).toEqual({});
    expect(removeEntry(s, 'nope')).toBe(s);
  });

  it('validates ratings and trims notes', () => {
    let s = setStatus(EMPTY_STATE, 'seed-001', 'towatch', t0);
    expect(() => setRating(s, 'seed-001', 5)).toThrow(/watched/);
    s = setStatus(s, 'seed-001', 'watched', t1);
    expect(() => setRating(s, 'seed-001', 6)).toThrow();
    expect(setRating(s, 'seed-001', 3).entries['seed-001']?.rating).toBe(3);
    expect(setNotes(s, 'seed-001', '  cinema  ').entries['seed-001']?.notes).toBe('cinema');
    expect(setNotes(s, 'seed-001', '   ').entries['seed-001']?.notes).toBeUndefined();
  });
});

describe('adding your own movies', () => {
  const input = { title: 'Paddington 2', year: 2017, genres: ['Family', 'Comedy'] as const };

  it('adds a custom movie straight into To-Watch', () => {
    const r = addCustomMovie(EMPTY_STATE, SEED_MOVIES, { ...input, genres: [...input.genres] }, { status: 'towatch', now: t0, makeId: () => 'custom-1' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.movie).toMatchObject({ id: 'custom-1', source: 'custom', director: 'Unknown' });
    expect(r.state.entries['custom-1']?.status).toBe('towatch');
    expect(allMovies(SEED_MOVIES, r.state)).toHaveLength(31);
  });

  it('rejects duplicates of the catalog, ignoring case and accents', () => {
    const r = addCustomMovie(EMPTY_STATE, SEED_MOVIES, { title: 'amelie', year: 2001, genres: ['Comedy'] }, { now: t0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toMatch(/already/);
  });

  it('reports every validation problem at once', () => {
    const r = addCustomMovie(EMPTY_STATE, SEED_MOVIES, { title: ' ', year: 1700, genres: [], runtimeMinutes: -5 }, { now: t0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(4);
  });

  it('deletes custom movies with their list entry, but never catalog movies', () => {
    const r = addCustomMovie(EMPTY_STATE, SEED_MOVIES, { ...input, genres: ['Family'] }, { status: 'watched', now: t0, makeId: () => 'custom-1' });
    if (!r.ok) throw new Error('setup failed');
    const s = deleteCustomMovie(r.state, 'custom-1');
    expect(s.customMovies).toEqual([]);
    expect(s.entries).toEqual({});
    expect(() => deleteCustomMovie(s, 'seed-001')).toThrow();
  });
});

describe('search, genres and stats', () => {
  it('finds by title or director, accent-insensitive, title-prefix first', () => {
    expect(searchMovies(SEED_MOVIES, 'AMÉLIE').map(m => m.id)).toEqual(['seed-013']);
    const nolan = searchMovies(SEED_MOVIES, 'nolan');
    expect(nolan).toHaveLength(4);
    expect(searchMovies(SEED_MOVIES, 'the')[0]?.title.startsWith('The')).toBe(true);
    expect(searchMovies(SEED_MOVIES, '', 'Animation').map(m => m.title)).toEqual(['Coco', 'Spirited Away', 'Toy Story']);
  });

  it('counts genres and totals', () => {
    let s = setStatus(EMPTY_STATE, 'seed-006', 'watched', t0); // Inception 148: Action, SF
    s = setStatus(s, 'seed-010', 'watched', t1); // Interstellar 169: SF, Drama
    s = setStatus(s, 'seed-030', 'towatch', t2); // Arrival: SF, Drama
    s = setRating(s, 'seed-006', 5);
    s = setRating(s, 'seed-010', 4);
    expect(genreBreakdown(SEED_MOVIES, s)[0]).toEqual({ genre: 'Science Fiction', watched: 2, toWatch: 1 });
    expect(computeStats(SEED_MOVIES, s)).toEqual({ watchedCount: 2, toWatchCount: 1, minutesWatched: 317, averageRating: 4.5 });
  });
});

describe('server catalog films in lists', () => {
  const film = (over: Partial<import('../data/types').Movie> = {}): import('../data/types').Movie => ({
    id: 'wd-Q170564',
    title: 'Paddington 2', // not one of the 30 built-in films
    year: 2017,
    genres: ['Comedy', 'Family'],
    director: 'Paul King',
    runtimeMinutes: 103,
    overview: '',
    source: 'catalog',
    posterUrl: 'https://image.tmdb.org/t/p/w185/x.jpg',
    ...over,
  });

  it('saves a copy so the list works offline, and drops it when removed', () => {
    const { state, movieId } = addFilmToList(EMPTY_STATE, SEED_MOVIES, film(), 'towatch', t0);
    expect(movieId).toBe('wd-Q170564');
    expect(state.catalogMovies['wd-Q170564']?.posterUrl).toContain('tmdb');
    expect(listByStatus(allMovies(SEED_MOVIES, state), state, 'towatch').map(r => r.movie.title)).toEqual(['Paddington 2']);
    const removed = removeEntry(state, movieId);
    expect(removed.catalogMovies).toEqual({});
    expect(removed.entries).toEqual({});
  });

  it('uses the built-in copy when the same film is already on the phone', () => {
    const builtIn = SEED_MOVIES[0]!;
    const { state, movieId } = addFilmToList(EMPTY_STATE, SEED_MOVIES, film({ id: 'wd-Q1', title: builtIn.title, year: builtIn.year }), 'watched', t0);
    expect(movieId).toBe(builtIn.id);
    expect(state.catalogMovies).toEqual({});
    expect(findLocalMatch(SEED_MOVIES, { id: 'wd-Q1', title: builtIn.title.toUpperCase(), year: builtIn.year })?.id).toBe(builtIn.id);
    expect(findLocalMatch(SEED_MOVIES, { id: 'wd-Q1', title: builtIn.title, year: builtIn.year + 1 })).toBeUndefined();
  });

  it('refreshes a saved copy only if it is in a list', () => {
    const { state } = addFilmToList(EMPTY_STATE, SEED_MOVIES, film({ posterUrl: null }), 'towatch', t0);
    expect(refreshCatalogMovie(state, film({ posterUrl: 'https://image.tmdb.org/t/p/w185/new.jpg' })).catalogMovies['wd-Q170564']?.posterUrl).toMatch(/new\.jpg$/);
    expect(refreshCatalogMovie(EMPTY_STATE, film())).toBe(EMPTY_STATE);
  });

  it('migrates v1 saved lists without losing anything', () => {
    const v1 = { customMovies: [], entries: { 'seed-001': { movieId: 'seed-001', status: 'towatch', addedAt: t0.toISOString() } } };
    expect(migrateCollectionState(v1, 1)).toEqual({ ...v1, catalogMovies: {} });
    expect(migrateCollectionState(null, 1)).toEqual(EMPTY_STATE);
  });
});

describe('sortListed', () => {
  const make = (id: string, title: string, year: number, runtimeMinutes: number, rating?: number) => ({
    movie: { id, title, year, genres: ['Drama' as const], director: '', runtimeMinutes, overview: '', source: 'seed' as const },
    entry: { movieId: id, status: 'watched' as const, addedAt: t0.toISOString(), rating },
  });
  const rows = [make('1', 'The Matrix', 1999, 136, 4), make('2', 'Alien', 1979, 117, 5), make('3', 'Zodiac', 2007, 0), make('4', 'Amélie', 2001, 122, 4)];
  const titles = (sort: Parameters<typeof sortListed>[1]) => sortListed(rows, sort).map(r => r.movie.title);

  it('sorts by title ignoring "The" and accents, both ways', () => {
    expect(titles('title')).toEqual(['Alien', 'Amélie', 'The Matrix', 'Zodiac']);
    expect(titles('title_desc')).toEqual(['Zodiac', 'The Matrix', 'Amélie', 'Alien']);
  });

  it('sorts by year, rating and runtime with title as the tie-break', () => {
    expect(titles('year_desc')).toEqual(['Zodiac', 'Amélie', 'The Matrix', 'Alien']);
    expect(titles('year_asc')).toEqual(['Alien', 'The Matrix', 'Amélie', 'Zodiac']);
    expect(titles('rating')).toEqual(['Alien', 'Amélie', 'The Matrix', 'Zodiac']);
    expect(titles('runtime_desc')).toEqual(['The Matrix', 'Amélie', 'Alien', 'Zodiac']); // unknown runtime last
  });

  it('"List order" keeps the given order and never mutates the input', () => {
    expect(titles('list')).toEqual(['The Matrix', 'Alien', 'Zodiac', 'Amélie']);
    expect(rows.map(r => r.movie.title)).toEqual(['The Matrix', 'Alien', 'Zodiac', 'Amélie']);
  });
});

describe('TV series', () => {
  const series = {
    id: 'wd-Q1079',
    title: 'Breaking Bad',
    year: 2008,
    genres: ['Crime' as const, 'Drama' as const],
    director: 'Vince Gilligan',
    runtimeMinutes: 47, // one episode
    overview: '',
    source: 'catalog' as const,
    kind: 'series' as const,
    endYear: 2013,
    seasons: 5,
    episodes: 62,
  };

  it('counts a series as episodes × episode length', () => {
    expect(watchMinutes(series)).toBe(47 * 62);
    expect(watchMinutes({ ...series, episodes: 0 })).toBe(0); // unknown → not guessed
    expect(watchMinutes({ runtimeMinutes: 148 })).toBe(148); // films (no kind) as before
  });

  it('adds a watched series to the hours in the stats', () => {
    const { state } = addFilmToList(EMPTY_STATE, SEED_MOVIES, series, 'watched', t0);
    expect(stats(allMovies(SEED_MOVIES, state), state).minutesWatched).toBe(47 * 62);
  });

  it('never mistakes a series for a built-in film with the same title and year', () => {
    const inception = SEED_MOVIES.find(m => m.title === 'Inception')!;
    const show = { ...series, id: 'wd-Q999', title: inception.title, year: inception.year };
    expect(findLocalMatch(SEED_MOVIES, show)).toBeUndefined();
    expect(findLocalMatch(SEED_MOVIES, { ...show, kind: 'film' })?.id).toBe(inception.id);
    // Added to a list, it gets its own saved copy instead of queueing the film.
    const { state, movieId } = addFilmToList(EMPTY_STATE, SEED_MOVIES, show, 'towatch', t0);
    expect(movieId).toBe('wd-Q999');
    expect(state.entries[inception.id]).toBeUndefined();
  });

  it('sorts "Longest first" by total watch time, so a long series beats a long film', () => {
    const film = { ...series, id: 'f', title: 'Long film', kind: 'film' as const, runtimeMinutes: 200 };
    const rows = [film, series].map(movie => ({ movie, entry: { movieId: movie.id, status: 'watched' as const, addedAt: t0.toISOString() } }));
    expect(sortListed(rows, 'runtime_desc').map(r => r.movie.title)).toEqual(['Breaking Bad', 'Long film']);
  });

  it('filters a list to films or series', () => {
    const rows = [{ movie: { kind: 'series' as const } }, { movie: {} }, { movie: { kind: 'film' as const } }];
    expect(filterByKind(rows, 'series')).toHaveLength(1);
    expect(filterByKind(rows, 'film')).toHaveLength(2); // no kind = film
    expect(filterByKind(rows, 'all')).toHaveLength(3);
  });

  it('marks titles saved by older versions as films (v2 → v3)', () => {
    const v2 = { customMovies: [], entries: {}, catalogMovies: { 'wd-Q1': { id: 'wd-Q1', title: 'Old', year: 2000, genres: [], director: '', runtimeMinutes: 90, overview: '', source: 'catalog' } } };
    expect(migrateCollectionState(v2, 2).catalogMovies['wd-Q1']?.kind).toBe('film');
    expect(migrateCollectionState({ ...v2, catalogMovies: { 'wd-Q2': { ...series } } }, 3).catalogMovies['wd-Q2']?.kind).toBe('series');
  });
});
