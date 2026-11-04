// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: zustand (MIT).
import { create } from 'zustand';
import { apiRequest, isApiError } from '../auth/authApi';
import { currentToken, useAuth } from '../auth/useAuth';
import { GENRES, type Genre, type Movie } from '../data/types';
import { TMDB_IMAGE_BASE, filmMatchKey, readSeriesFields, type CatalogKind, type CatalogSort } from './catalogLogic';

export interface FilmPage {
  films: Movie[];
  total: number;
  nextOffset: number | null;
}

export interface CatalogInfo {
  films: number;
  series: number;
  posters: number;
  importedAt: string | null;
  credits: string[];
}

async function authed<T>(path: string): Promise<T> {
  const token = currentToken();
  if (!token) throw { status: 401, message: 'Signed out' };
  try {
    return await apiRequest<T>('GET', path, { token, timeoutMs: 15_000 });
  } catch (e) {
    if (isApiError(e) && e.status === 401) void useAuth.getState().signOut(); // session revoked/expired
    throw e;
  }
}

// Only accept poster URLs from TMDB's HTTPS image CDN, whatever the server sends.
const safePoster = (v: unknown) => (typeof v === 'string' && v.startsWith(`${TMDB_IMAGE_BASE}/`) ? v : null);

/** Turns a server film or series into the app's Movie, dropping anything unexpected. */
export function toMovie(raw: unknown): Movie | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r.id !== 'string' || !/^wd-Q\d+$/.test(r.id) || typeof r.title !== 'string') return null;
  const series = readSeriesFields(r);
  return {
    ...(series.kind === 'series' ? series : { kind: 'film' as const }),
    id: r.id,
    title: r.title,
    year: Number.isInteger(r.year) ? (r.year as number) : 0,
    genres: Array.isArray(r.genres) ? (r.genres.filter(g => (GENRES as readonly unknown[]).includes(g)) as Genre[]) : [],
    director: typeof r.director === 'string' ? r.director : '',
    runtimeMinutes: Number.isInteger(r.runtimeMinutes) ? (r.runtimeMinutes as number) : 0,
    overview: typeof r.overview === 'string' ? r.overview : '',
    source: 'catalog',
    posterUrl: safePoster(r.posterUrl),
    posterUrlLarge: safePoster(r.posterUrlLarge),
  };
}

export async function fetchFilms(p: { kind: CatalogKind; q: string; genre: Genre | undefined; sort: CatalogSort; offset: number }): Promise<FilmPage> {
  const params = new URLSearchParams({ kind: p.kind, sort: p.sort, offset: String(p.offset) });
  if (p.q.trim()) params.set('q', p.q.trim());
  if (p.genre) params.set('genre', p.genre);
  const page = await authed<{ films: unknown[]; total: number; nextOffset: number | null }>(`/films?${params}`);
  const films = page.films.map(toMovie).filter((m): m is Movie => m !== null);
  useFilmCache.getState().remember(films);
  return { films, total: Number(page.total) || 0, nextOffset: typeof page.nextOffset === 'number' ? page.nextOffset : null };
}

export async function fetchFilm(id: string): Promise<Movie | null> {
  const { film } = await authed<{ film: unknown }>(`/films/${encodeURIComponent(id)}`);
  const movie = toMovie(film);
  if (movie) useFilmCache.getState().remember([movie]);
  return movie;
}

export const fetchCatalogInfo = () => authed<CatalogInfo>('/catalog');

// ---------- Films seen while browsing (so the detail screen opens instantly) ----------

const MAX_CACHED = 2000;

interface FilmCache {
  films: Record<string, Movie>;
  remember: (films: Movie[]) => void;
}

export const useFilmCache = create<FilmCache>()(set => ({
  films: {},
  remember: films =>
    set(state => {
      const next = { ...state.films };
      for (const f of films) {
        delete next[f.id]; // re-insert so the newest are kept when trimming
        next[f.id] = f;
      }
      const ids = Object.keys(next);
      for (const id of ids.slice(0, Math.max(0, ids.length - MAX_CACHED))) delete next[id];
      return { films: next };
    }),
}));

// Forget browsed films on sign-out.
useAuth.subscribe((s, prev) => {
  if (prev.status === 'signedIn' && s.status !== 'signedIn') {
    useFilmCache.setState({ films: {} });
    useFilmLinks.setState({ byKey: {} });
  }
});

// ---------- Posters for films the phone knows by another id ----------
// The 30 built-in films and films you added yourself aren't catalog ids, so they're matched to the
// catalog by title and year (one request for all of them) to borrow their poster and details.

interface FilmLinks {
  /** filmMatchKey → the matching catalog film, or null when there is none. */
  byKey: Record<string, Movie | null>;
}

export const useFilmLinks = create<FilmLinks>(() => ({ byKey: {} }));
const inFlight = new Set<string>();

export async function linkLocalFilms(movies: readonly Movie[], onRefreshed?: (film: Movie) => void): Promise<void> {
  const known = useFilmLinks.getState().byKey;
  // Title matching is for films; a saved series gets fresh details when its page is opened.
  const pending = movies.filter(
    m => m.kind !== 'series' && !m.posterUrl && m.year > 0 && !(filmMatchKey(m.title, m.year) in known) && !inFlight.has(filmMatchKey(m.title, m.year)),
  );
  if (pending.length === 0) return;
  const keys = pending.map(m => filmMatchKey(m.title, m.year));
  keys.forEach(k => inFlight.add(k));
  const token = currentToken();
  try {
    if (!token) return;
    const res = await apiRequest<{ matches: unknown[] }>('POST', '/films/match', {
      token,
      body: { films: pending.slice(0, 500).map(m => ({ title: m.title, year: m.year })) },
    });
    const matched = res.matches.map(toMovie);
    useFilmLinks.setState(s => {
      const byKey = { ...s.byKey };
      keys.forEach((k, i) => {
        const film = matched[i] ?? null;
        // A match whose poster isn't fetched yet is retried next time instead of being remembered.
        if (!film || film.posterUrl) byKey[k] = film;
      });
      return { byKey };
    });
    // Saved copies of catalog films that were missing a poster get the fresh details.
    matched.forEach((film, i) => {
      if (film?.posterUrl && pending[i]!.source === 'catalog' && pending[i]!.id === film.id) onRefreshed?.(film);
    });
  } catch {
    // offline: try again on the next change
  } finally {
    keys.forEach(k => inFlight.delete(k));
  }
}

/** The catalog film linked to a phone-only film (for its poster/overview), if any. */
export function useLinkedFilm(movie: Pick<Movie, 'title' | 'year' | 'source'>): Movie | null {
  return useFilmLinks(s => (movie.source === 'catalog' ? null : (s.byKey[filmMatchKey(movie.title, movie.year)] ?? null)));
}
