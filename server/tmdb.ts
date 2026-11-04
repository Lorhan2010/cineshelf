// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Minimal TMDB client used by the server to look up posters (and fill gaps in Wikidata: overview,
// director, runtime). The key lives only in server/.env — the app never sees it — and is never logged.
import type { TmdbDetails } from './catalog.ts';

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
  /** null = TMDB unreachable / not configured / rate-limited for too long (try again later). */
  movie(tmdbId: number): Promise<TmdbDetails | null>;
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

  async function movie(tmdbId: number): Promise<TmdbDetails | null> {
    if (!configured || !Number.isInteger(tmdbId) || tmdbId <= 0) return null;
    await acquire();
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const url = new URL(`${API}/movie/${tmdbId}`);
        url.searchParams.set('append_to_response', 'credits');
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
        const body = (await res.json()) as {
          poster_path?: string | null;
          overview?: string;
          runtime?: number | null;
          credits?: { crew?: Array<{ job?: string; name?: string }> };
        };
        const directors = (body.credits?.crew ?? []).filter(c => c.job === 'Director' && c.name).map(c => c.name!);
        return {
          status: 'ok',
          posterPath: typeof body.poster_path === 'string' ? body.poster_path : null,
          overview: (body.overview ?? '').slice(0, 2000),
          director: [...new Set(directors)].slice(0, 2).join(', '),
          runtime: Number.isInteger(body.runtime) && body.runtime! > 0 && body.runtime! < 1000 ? body.runtime! : 0,
        };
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

  return { configured, check, movie };
}
