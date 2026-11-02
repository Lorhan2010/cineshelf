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

export const EMPTY_STATE: CollectionState = { customMovies: [], entries: {} };

const FIRST_FILM_YEAR = 1888;

/** Lower-case, trim and strip accents so "amelie" finds "Amélie". */
export function normalize(text: string): string {
  const base = typeof text.normalize === 'function' ? text.normalize('NFD') : text;
  return base.replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function allMovies(catalog: readonly Movie[], state: CollectionState): Movie[] {
  return [...catalog, ...state.customMovies];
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
  return { ...state, entries: rest };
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
      minutesWatched += movie.runtimeMinutes;
      if (entry.rating !== undefined) ratings.push(entry.rating);
    } else {
      toWatchCount += 1;
    }
  }
  const averageRating =
    ratings.length === 0 ? null : Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10;
  return { watchedCount, toWatchCount, minutesWatched, averageRating };
}
