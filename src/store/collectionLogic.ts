// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Pure functions for the collection. No React, no storage: easy to unit test and reuse on a server.
import {
  GENRES,
  type CollectionEntry,
  type CollectionState,
  type Genre,
  type Movie,
  type MovieInput,
  type WatchStatus,
} from '../data/types';
import { filmMatchKey, sortTitle } from '../catalog/catalogLogic';

export const EMPTY_STATE: CollectionState = { customMovies: [], entries: {}, catalogMovies: {} };

const FIRST_FILM_YEAR = 1888;

/** Lower-case, trim and strip accents so "amelie" finds "Amélie". */
export function normalize(text: string): string {
  const base = typeof text.normalize === 'function' ? text.normalize('NFD') : text;
  return base.replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Every movie the phone knows: built-in, your own, and saved copies of server-catalog films in your lists. */
export function allMovies(catalog: readonly Movie[], state: CollectionState): Movie[] {
  return [...catalog, ...state.customMovies, ...Object.values(state.catalogMovies ?? {})];
}

/**
 * The phone's own copy of a film, if it already has one: same id, or same title + year
 * (so "Inception" from the server catalog is the built-in Inception, not a duplicate).
 * A TV series only ever matches by id: the built-in and hand-added titles are all films.
 */
export function findLocalMatch(movies: readonly Movie[], film: Pick<Movie, 'id' | 'title' | 'year' | 'kind'>): Movie | undefined {
  const byId = movies.find(m => m.id === film.id);
  if (byId || film.kind === 'series') return byId;
  const key = filmMatchKey(film.title, film.year);
  return movies.find(m => m.source !== 'catalog' && (m.kind ?? 'film') === 'film' && filmMatchKey(m.title, m.year) === key);
}

/**
 * Put a film from the server catalog in a list. Keeps a copy of its details on the phone so
 * the list works offline; if the phone already has the same film, that one is used instead.
 */
export function addFilmToList(
  state: CollectionState,
  localMovies: readonly Movie[],
  film: Movie,
  status: WatchStatus,
  now: Date = new Date(),
): { state: CollectionState; movieId: string } {
  const local = findLocalMatch(localMovies, film);
  if (local && local.source !== 'catalog') return { state: setStatus(state, local.id, status, now), movieId: local.id };
  const withCopy: CollectionState = { ...state, catalogMovies: { ...(state.catalogMovies ?? {}), [film.id]: { ...film, source: 'catalog' } } };
  return { state: setStatus(withCopy, film.id, status, now), movieId: film.id };
}

/**
 * Upgrades saved lists from older app versions (zustand `persist` migrate).
 * v1 → v2: added `catalogMovies`, saved copies of server-catalog films in your lists.
 * v2 → v3: titles gained a `kind` (film | series); everything saved before then is a film.
 */
export function migrateCollectionState(persisted: unknown, version: number): CollectionState {
  const old = (persisted && typeof persisted === 'object' ? persisted : {}) as Partial<CollectionState>;
  const copies = version >= 2 && old.catalogMovies && typeof old.catalogMovies === 'object' ? old.catalogMovies : {};
  return {
    customMovies: Array.isArray(old.customMovies) ? old.customMovies : [],
    entries: old.entries && typeof old.entries === 'object' ? old.entries : {},
    catalogMovies:
      version >= 3
        ? copies
        : Object.fromEntries(Object.entries(copies).map(([id, m]) => [id, { ...m, kind: m.kind ?? 'film' }])),
  };
}

/** Minutes it takes to watch a title: a film's runtime, or a series' episode length × episodes (0 if unknown). */
export function watchMinutes(m: Pick<Movie, 'runtimeMinutes' | 'kind' | 'episodes'>): number {
  if (m.kind === 'series') return m.runtimeMinutes > 0 && (m.episodes ?? 0) > 0 ? m.runtimeMinutes * m.episodes! : 0;
  return Math.max(0, m.runtimeMinutes);
}

export type KindFilter = 'all' | 'film' | 'series';

/** Keeps only films or only series (titles without a kind are films). */
export function filterByKind<T extends { movie: Pick<Movie, 'kind'> }>(rows: readonly T[], kind: KindFilter): T[] {
  return kind === 'all' ? [...rows] : rows.filter(r => (r.movie.kind ?? 'film') === kind);
}

/** Refresh the saved copy of a catalog film (e.g. its poster arrived later). Ignored if it isn't saved. */
export function refreshCatalogMovie(state: CollectionState, film: Movie): CollectionState {
  if (!state.catalogMovies?.[film.id]) return state;
  return { ...state, catalogMovies: { ...state.catalogMovies, [film.id]: { ...film, source: 'catalog' } } };
}

export function findMovie(movies: readonly Movie[], id: string): Movie | undefined {
  return movies.find(m => m.id === id);
}

// ---------- List membership ----------

/** Put a movie in Watched or To-Watch (adds it if new, moves it if already listed). */
export function setStatus(
  state: CollectionState,
  movieId: string,
  status: WatchStatus,
  now: Date = new Date(),
): CollectionState {
  const prev = state.entries[movieId];
  const ts = now.toISOString();
  const entry: CollectionEntry = {
    movieId,
    status,
    addedAt: prev?.addedAt ?? ts,
    watchedAt: status === 'watched' ? (prev?.status === 'watched' ? prev.watchedAt : ts) : undefined,
    rating: status === 'watched' ? prev?.rating : undefined,
    notes: prev?.notes,
  };
  return { ...state, entries: { ...state.entries, [movieId]: entry } };
}

/** Swipe action: To-Watch ↔ Watched. A movie not yet listed goes to To-Watch. */
export function toggleStatus(state: CollectionState, movieId: string, now: Date = new Date()): CollectionState {
  const current = state.entries[movieId]?.status;
  return setStatus(state, movieId, current === 'towatch' ? 'watched' : 'towatch', now);
}

export function removeEntry(state: CollectionState, movieId: string): CollectionState {
  if (!state.entries[movieId]) return state;
  const { [movieId]: _removed, ...rest } = state.entries;
  // A catalog film's saved copy only exists for the list, so it goes too.
  const { [movieId]: _copy, ...catalogMovies } = state.catalogMovies ?? {};
  return { ...state, entries: rest, catalogMovies };
}

export function setRating(state: CollectionState, movieId: string, rating: number | undefined): CollectionState {
  const entry = state.entries[movieId];
  if (!entry) throw new Error('Add the movie to a list before rating it.');
  if (entry.status !== 'watched') throw new Error('Only watched movies can be rated.');
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    throw new Error('Rating must be a whole number from 1 to 5.');
  }
  return { ...state, entries: { ...state.entries, [movieId]: { ...entry, rating } } };
}

export function setNotes(state: CollectionState, movieId: string, notes: string): CollectionState {
  const entry = state.entries[movieId];
  if (!entry) throw new Error('Add the movie to a list before writing notes.');
  const trimmed = notes.trim();
  return {
    ...state,
    entries: { ...state.entries, [movieId]: { ...entry, notes: trimmed === '' ? undefined : trimmed } },
  };
}

// ---------- Adding your own movies ----------

export function validateMovieInput(
  input: MovieInput,
  existing: readonly Movie[],
  currentYear: number = new Date().getFullYear(),
): string[] {
  const errors: string[] = [];
  const title = input.title.trim();
  if (title === '') errors.push('Title is required.');
  if (title.length > 200) errors.push('Title must be 200 characters or fewer.');
  if (!Number.isInteger(input.year) || input.year < FIRST_FILM_YEAR || input.year > currentYear + 5) {
    errors.push(`Year must be between ${FIRST_FILM_YEAR} and ${currentYear + 5}.`);
  }
  if (input.genres.length === 0) errors.push('Pick at least one genre.');
  const unknown = input.genres.filter(g => !(GENRES as readonly string[]).includes(g));
  if (unknown.length > 0) errors.push(`Unknown genre: ${unknown.join(', ')}.`);
  if (
    input.runtimeMinutes !== undefined &&
    (!Number.isInteger(input.runtimeMinutes) || input.runtimeMinutes < 1 || input.runtimeMinutes > 1000)
  ) {
    errors.push('Runtime must be a whole number of minutes (1–1000).');
  }
  if (title !== '' && existing.some(m => normalize(m.title) === normalize(title) && m.year === input.year)) {
    errors.push(`"${title}" (${input.year}) is already in the database.`);
  }
  return errors;
}

export type AddMovieResult =
  | { ok: true; state: CollectionState; movie: Movie }
  | { ok: false; errors: string[] };

/** Add a movie that isn't in the catalog, and optionally place it straight into a list. */
export function addCustomMovie(
  state: CollectionState,
  catalog: readonly Movie[],
  input: MovieInput,
  options: { status?: WatchStatus; now?: Date; makeId?: () => string } = {},
): AddMovieResult {
  const now = options.now ?? new Date();
  const errors = validateMovieInput(input, allMovies(catalog, state), now.getFullYear());
  if (errors.length > 0) return { ok: false, errors };

  const movie: Movie = {
    id: (options.makeId ?? defaultId)(),
    title: input.title.trim(),
    year: input.year,
    genres: [...new Set(input.genres)],
    director: input.director?.trim() || 'Unknown',
    runtimeMinutes: input.runtimeMinutes ?? 0,
    overview: input.overview?.trim() ?? '',
    source: 'custom',
  };
  let next: CollectionState = { ...state, customMovies: [...state.customMovies, movie] };
  if (options.status) next = setStatus(next, movie.id, options.status, now);
  return { ok: true, state: next, movie };
}

/** Delete a movie the user added (catalog movies can only be removed from lists). */
export function deleteCustomMovie(state: CollectionState, movieId: string): CollectionState {
  if (!state.customMovies.some(m => m.id === movieId)) {
    throw new Error('Only movies you added yourself can be deleted.');
  }
  return removeEntry({ ...state, customMovies: state.customMovies.filter(m => m.id !== movieId) }, movieId);
}

function defaultId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- Queries for the screens ----------

export interface ListedMovie {
  movie: Movie;
  entry: CollectionEntry;
}

/** Watched: most recently watched first. To-Watch: oldest addition first (a queue). */
export function listByStatus(movies: readonly Movie[], state: CollectionState, status: WatchStatus): ListedMovie[] {
  const rows: ListedMovie[] = [];
  for (const entry of Object.values(state.entries)) {
    if (entry.status !== status) continue;
    const movie = findMovie(movies, entry.movieId);
    if (movie) rows.push({ movie, entry });
  }
  return rows.sort((a, b) =>
    status === 'watched'
      ? (b.entry.watchedAt ?? '').localeCompare(a.entry.watchedAt ?? '')
      : a.entry.addedAt.localeCompare(b.entry.addedAt),
  );
}

export const LIST_SORTS = [
  { id: 'list', label: 'List order' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'title_desc', label: 'Title Z–A' },
  { id: 'year_desc', label: 'Newest first' },
  { id: 'year_asc', label: 'Oldest first' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'runtime_desc', label: 'Longest first' },
] as const;
export type ListSort = (typeof LIST_SORTS)[number]['id'];

/**
 * Re-orders a list. "List order" keeps listByStatus's order (To-Watch as a queue, Watched newest first).
 * Ties always fall back to title, so the order never jumps around.
 */
export function sortListed(rows: readonly ListedMovie[], sort: ListSort): ListedMovie[] {
  if (sort === 'list') return [...rows];
  const byTitle = (a: ListedMovie, b: ListedMovie) => sortTitle(a.movie.title).localeCompare(sortTitle(b.movie.title)) || a.movie.year - b.movie.year;
  const cmp: Record<Exclude<ListSort, 'list'>, (a: ListedMovie, b: ListedMovie) => number> = {
    title: byTitle,
    title_desc: (a, b) => byTitle(b, a),
    year_desc: (a, b) => b.movie.year - a.movie.year || byTitle(a, b),
    year_asc: (a, b) => a.movie.year - b.movie.year || byTitle(a, b),
    rating: (a, b) => (b.entry.rating ?? 0) - (a.entry.rating ?? 0) || byTitle(a, b),
    // Total watch time (a series counts all its episodes); unknown (0) goes last.
    runtime_desc: (a, b) => (watchMinutes(b.movie) || -1) - (watchMinutes(a.movie) || -1) || byTitle(a, b),
  };
  return [...rows].sort(cmp[sort]);
}

/** Search title and director; optionally restrict to one genre. Empty query lists everything. */
export function searchMovies(movies: readonly Movie[], query: string, genre?: Genre): Movie[] {
  const q = normalize(query);
  return movies
    .filter(m => !genre || m.genres.includes(genre))
    .filter(m => q === '' || normalize(m.title).includes(q) || normalize(m.director).includes(q))
    .sort((a, b) => {
      // Titles that start with the query rank first, then alphabetical.
      const aStarts = normalize(a.title).startsWith(q) ? 0 : 1;
      const bStarts = normalize(b.title).startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.title.localeCompare(b.title);
    });
}

export interface GenreCount {
  genre: Genre;
  watched: number;
  toWatch: number;
}

/** Per-genre counts of the user's collection, busiest genre first; genres with nothing listed are omitted. */
export function genreBreakdown(movies: readonly Movie[], state: CollectionState): GenreCount[] {
  const counts = new Map<Genre, GenreCount>();
  for (const entry of Object.values(state.entries)) {
    const movie = findMovie(movies, entry.movieId);
    if (!movie) continue;
    for (const genre of movie.genres) {
      const row = counts.get(genre) ?? { genre, watched: 0, toWatch: 0 };
      if (entry.status === 'watched') row.watched += 1;
      else row.toWatch += 1;
      counts.set(genre, row);
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.watched + b.toWatch - (a.watched + a.toWatch) || a.genre.localeCompare(b.genre),
  );
}

export interface CollectionStats {
  watchedCount: number;
  toWatchCount: number;
  minutesWatched: number;
  averageRating: number | null;
}

export function computeStats(movies: readonly Movie[], state: CollectionState): CollectionStats {
  let watchedCount = 0;
  let toWatchCount = 0;
  let minutesWatched = 0;
  const ratings: number[] = [];
  for (const entry of Object.values(state.entries)) {
    const movie = findMovie(movies, entry.movieId);
    if (!movie) continue;
    if (entry.status === 'watched') {
      watchedCount += 1;
      minutesWatched += watchMinutes(movie);
      if (entry.rating !== undefined) ratings.push(entry.rating);
    } else {
      toWatchCount += 1;
    }
  }
  const averageRating =
    ratings.length === 0 ? null : Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10;
  return { watchedCount, toWatchCount, minutesWatched, averageRating };
}
