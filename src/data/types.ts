// Domain types shared by the whole app.

export const GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Crime',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Music',
  'Musical',
  'Romance',
  'Science Fiction',
  'Thriller',
] as const;

export type Genre = (typeof GENRES)[number];

export type WatchStatus = 'watched' | 'towatch';

/** A movie the app knows about: either from the bundled catalog or added by the user. */
export interface Movie {
  id: string;
  title: string;
  year: number;
  genres: Genre[];
  director: string;
  runtimeMinutes: number;
  overview: string;
  source: 'seed' | 'custom';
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
}
