// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:fs, node:url. Data: Wikidata Query Service (CC0).
//
// Shared by the film and TV-series importers: talking to the Wikidata Query Service politely
// (identified, retried, rate-limit aware) and caching every answer on disk.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ENDPOINT = 'https://query.wikidata.org/sparql';
// Wikimedia asks automated clients to identify themselves.
const USER_AGENT = 'CineShelf/0.3 (self-hosted personal movie app; one-off catalog import)';
export const CACHE_DIR = fileURLToPath(new URL('../data/wikidata/', import.meta.url));

export type Bindings = Array<Record<string, { value: string } | undefined>>;

/** The query took too long (Wikidata stops at 60 s); callers split the work and try again. */
export class TooSlow extends Error {}

export async function sparql(query: string): Promise<Bindings> {
  for (let attempt = 0; attempt < 4; attempt++) {
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT },
        body: new URLSearchParams({ query }),
        signal: AbortSignal.timeout(80_000),
      });
    } catch {
      if (attempt >= 1) throw new TooSlow();
      continue;
    }
    if (res.ok) {
      const text = await res.text();
      // WDQS can stream a partial answer followed by an error when it hits its 60 s limit.
      try {
        return (JSON.parse(text) as { results: { bindings: Bindings } }).results.bindings;
      } catch {
        throw new TooSlow();
      }
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after')) || 30;
      console.log(`  rate-limited by Wikidata, waiting ${wait}s`);
      await new Promise(r => setTimeout(r, wait * 1000));
      continue;
    }
    if (res.status >= 500) {
      if (attempt >= 2) throw new TooSlow();
      await new Promise(r => setTimeout(r, 5000 * (attempt + 1)));
      continue;
    }
    throw new Error(`Wikidata answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  }
  throw new TooSlow();
}

/** Returns the cached answer for `name`, or loads it once and caches it (so re-runs are quick and polite). */
export function cached<T>(name: string, load: () => Promise<T>): Promise<T> {
  mkdirSync(CACHE_DIR, { recursive: true });
  const file = `${CACHE_DIR}${name}.json`;
  if (existsSync(file)) return Promise.resolve(JSON.parse(readFileSync(file, 'utf8')) as T);
  return load().then(v => {
    writeFileSync(file, JSON.stringify(v));
    return v;
  });
}

/** Wikidata entity id from a full URI: "http://www.wikidata.org/entity/Q25188" → "Q25188". */
export const qidOf = (uri: string) => uri.split('/').pop()!;

/** Wikidata durations are minutes almost always; a few are in seconds. */
export function parseRuntime(v: string | null | undefined): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 1000) return Math.round(n);
  const minutes = Math.round(n / 60);
  return minutes > 0 && minutes < 1000 ? minutes : 0;
}

/** Runs `work` over `items` with a few workers (Wikidata's fair use allows a handful of parallel queries). */
export async function inParallel<T>(items: readonly T[], workers: number, work: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < items.length) {
        const i = next++;
        await work(items[i]!, i);
      }
    }),
  );
}
