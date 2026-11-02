import { describe, expect, it } from 'vitest';
import { SEED_MOVIES } from '../data/seedMovies';
import { GENRES } from '../data/types';
import {
  EMPTY_STATE,
  addCustomMovie,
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
