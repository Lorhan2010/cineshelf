// Domain types shared by the whole app.

export const GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Musical',
  'Mystery',
  'Romance',
  'Science Fiction',
  'Thriller',
  'War',
  'Western',
] as const;

export type Genre = (typeof GENRES)[number];

export type WatchStatus = 'watched' | 'towatch';

/** A movie the app knows about: built-in, added by the user, or from the server's catalog. */
export interface Movie {
  id: string;
  title: string;
  year: number;
  genres: Genre[];
  director: string;
  runtimeMinutes: number;
  overview: string;
  source: 'seed' | 'custom' | 'catalog';
  /** 'film' (the default when missing) or 'series'. */
  kind?: 'film' | 'series';
  /** Series only: the last year it aired; null/undefined while it is still running. */
  endYear?: number | null;
  /** Series only. `runtimeMinutes` is then the length of one episode. */
  seasons?: number;
  episodes?: number;
  network?: string;
  seriesStatus?: 'ended' | 'ongoing' | '';
  /** Poster image URLs (TMDB CDN); missing → the colored letter tile. */
  posterUrl?: string | null;
  posterUrlLarge?: string | null;
}

/** What the user types into the "Add movie" form. */
export interface MovieInput {
  title: string;
  year: number;
  genres: Genre[];
  director?: string;
  runtimeMinutes?: number;
  overview?: string;
}

/** A movie's place in the user's collection. */
export interface CollectionEntry {
  movieId: string;
  status: WatchStatus;
  addedAt: string; // ISO 8601
  watchedAt?: string; // ISO 8601, only when status === 'watched'
  rating?: number; // 1–5 stars
  notes?: string;
}

/** Everything that is persisted on the device. */
export interface CollectionState {
  customMovies: Movie[];
  entries: Record<string, CollectionEntry>;
  /** Details of server-catalog films that are in a list, so lists work offline. */
  catalogMovies: Record<string, Movie>;
}
