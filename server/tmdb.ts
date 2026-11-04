// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Minimal TMDB client used by the server to look up posters (and fill gaps in Wikidata: overview,
// director, runtime). The key lives only in server/.env — the app never sees it — and is never logged.
import type { TmdbDetails, TmdbMediaType } from './catalog.ts';

export interface TmdbOptions {
  /** TMDB "API Read Access Token" (v4, sent as a Bearer token). Preferred. */
  readToken?: string;
  /** TMDB "API Key" (v3, sent as ?api_key=). Used if no read token is set. */
  apiKey?: string;
  fetchImpl?: typeof fetch;
  maxConcurrent?: number;
  timeoutMs?: number;
}

export interface TmdbClient {
  configured: boolean;
  /** Verifies the key before a bulk job: 'ok', 'unauthorized' (bad key) or 'unreachable'. */
  check(): Promise<'ok' | 'unauthorized' | 'unreachable'>;
  /**
   * Details of a film ('movie') or TV series ('tv'): poster, overview, director/creators, runtime, and for
   * series seasons, episodes, network and whether it has ended. null = TMDB unreachable / not configured /
   * rate-limited for too long (try again later).
   */
  details(media: TmdbMediaType, tmdbId: number): Promise<TmdbDetails | null>;
}

interface TmdbMovieBody {
  poster_path?: string | null;
  overview?: string;
  runtime?: number | null;
  credits?: { crew?: Array<{ job?: string; name?: string }> };
}

interface TmdbTvBody {
  poster_path?: string | null;
  overview?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  episode_run_time?: number[];
  last_episode_to_air?: { runtime?: number | null } | null;
  created_by?: Array<{ name?: string }>;
  networks?: Array<{ name?: string }>;
  status?: string;
  last_air_date?: string | null;
}

const minutes = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 1000 ? (v as number) : 0);
const count = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 100_000 ? (v as number) : 0);

function parseMovie(body: TmdbMovieBody): TmdbDetails {
  const directors = (body.credits?.crew ?? []).filter(c => c.job === 'Director' && c.name).map(c => c.name!);
  return {
    status: 'ok',
    posterPath: typeof body.poster_path === 'string' ? body.poster_path : null,
    overview: (body.overview ?? '').slice(0, 2000),
    director: [...new Set(directors)].slice(0, 2).join(', '),
    runtime: minutes(body.runtime),
  };
}

/** TMDB TV status → ended / still running ("Returning Series", "In Production", "Planned", …). */
function parseTv(body: TmdbTvBody): TmdbDetails {
  const ended = body.status === 'Ended' || body.status === 'Canceled';
  const lastYear = Number((body.last_air_date ?? '').slice(0, 4));
  return {
    status: 'ok',
    posterPath: typeof body.poster_path === 'string' ? body.poster_path : null,
    overview: (body.overview ?? '').slice(0, 2000),
    director: [...new Set((body.created_by ?? []).map(c => c.name).filter((n): n is string => !!n))].slice(0, 2).join(', '),
    runtime: minutes(body.episode_run_time?.find(m => m > 0)) || minutes(body.last_episode_to_air?.runtime),
    seasons: count(body.number_of_seasons),
    episodes: count(body.number_of_episodes),
    network: (body.networks?.[0]?.name ?? '').slice(0, 120),
    seriesStatus: body.status ? (ended ? 'ended' : 'ongoing') : '',
    endYear: ended && lastYear > 1900 ? lastYear : null,
    lastAirYear: lastYear > 1900 ? lastYear : 0,
  };
}

const API = 'https://api.themoviedb.org/3';

export function createTmdb(opts: TmdbOptions): TmdbClient {
  const readToken = opts.readToken?.trim();
  const apiKey = opts.apiKey?.trim();
  const configured = Boolean(readToken || apiKey);
  const doFetch = opts.fetchImpl ?? fetch;
  const max = opts.maxConcurrent ?? 6;
  const timeoutMs = opts.timeoutMs ?? 8000;

  // Tiny semaphore so bursts (a page of 40 films, or the bulk sync) stay under TMDB's rate limit.
  let active = 0;
  const waiting: Array<() => void> = [];
  const acquire = () => (active < max ? (active++, Promise.resolve()) : new Promise<void>(r => waiting.push(r)));
  const release = () => {
    const next = waiting.shift();
    if (next) next();
    else active--;
  };

  async function details(media: TmdbMediaType, tmdbId: number): Promise<TmdbDetails | null> {
    if (!configured || !Number.isInteger(tmdbId) || tmdbId <= 0 || (media !== 'movie' && media !== 'tv')) return null;
    await acquire();
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const url = new URL(`${API}/${media}/${tmdbId}`);
        if (media === 'movie') url.searchParams.set('append_to_response', 'credits'); // directors
        url.searchParams.set('language', 'en-US');
        if (!readToken && apiKey) url.searchParams.set('api_key', apiKey);
        let res: Response;
        try {
          res = await doFetch(url, {
            headers: { Accept: 'application/json', ...(readToken ? { Authorization: `Bearer ${readToken}` } : {}) },
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch {
          return null; // network trouble: leave uncached, retried on a later request
        }
        if (res.status === 404) return { status: 'not_found', posterPath: null, overview: '', director: '', runtime: 0 };
        if (res.status === 429 || res.status >= 500) {
          const wait = Math.min(10, Number(res.headers.get('retry-after')) || 2 ** attempt);
          await new Promise(r => setTimeout(r, wait * 1000));
          continue;
        }
        if (!res.ok) return null; // 401 (bad key) etc.: don't cache, don't retry
        const body: unknown = await res.json();
        return media === 'tv' ? parseTv(body as TmdbTvBody) : parseMovie(body as TmdbMovieBody);
      }
      return null;
    } finally {
      release();
    }
  }

  async function check(): Promise<'ok' | 'unauthorized' | 'unreachable'> {
    if (!configured) return 'unauthorized';
    const url = new URL(`${API}/authentication`);
    if (!readToken && apiKey) url.searchParams.set('api_key', apiKey);
    try {
      const res = await doFetch(url, {
        headers: { Accept: 'application/json', ...(readToken ? { Authorization: `Bearer ${readToken}` } : {}) },
        signal: AbortSignal.timeout(timeoutMs),
      });
      return res.ok ? 'ok' : res.status === 401 ? 'unauthorized' : 'unreachable';
    } catch {
      return 'unreachable';
    }
  }

  return { configured, check, details };
}
