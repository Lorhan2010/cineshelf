// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:fs, node:url, node:util.
// Builds the film catalog from Wikidata (CC0 data): `npm run import:films`
//   --target 20000   how many films to keep (the best-known ones, by number of Wikipedia editions)
//   --min-links 8    only consider films with at least this many Wikipedia language editions
//
// Two steps, both cached in server/data/wikidata/ so a re-run (or a resumed one) is fast and polite:
//   1. one query lists every film that has a TMDB movie id, with its popularity (~40 s)
//   2. details for the top films are fetched by id, a few hundred at a time
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catalogQueries, type ImportFilm } from '../catalog.ts';
import { openDatabase } from '../db.ts';
import { mapGenres } from './genreMap.ts';

const { values: args } = parseArgs({
  options: {
    target: { type: 'string', default: '20000' },
    'min-links': { type: 'string', default: '8' },
    'db-path': { type: 'string' },
  },
});
const TARGET = Number(args.target);
const MIN_LINKS = Number(args['min-links']);
const BATCH = 250;

const ENDPOINT = 'https://query.wikidata.org/sparql';
// Wikimedia asks automated clients to identify themselves.
const USER_AGENT = 'CineShelf/0.3 (self-hosted personal movie app; one-off catalog import)';
const CACHE_DIR = fileURLToPath(new URL('../data/wikidata/', import.meta.url));

type Bindings = Array<Record<string, { value: string } | undefined>>;
class TooSlow extends Error {}

async function sparql(query: string): Promise<Bindings> {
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

function cached<T>(name: string, load: () => Promise<T>): Promise<T> {
  const file = `${CACHE_DIR}${name}.json`;
  if (existsSync(file)) return Promise.resolve(JSON.parse(readFileSync(file, 'utf8')) as T);
  return load().then(v => {
    writeFileSync(file, JSON.stringify(v));
    return v;
  });
}

// ---------- Step 1: which films, and how well known ----------

async function listFilms(): Promise<Array<{ qid: string; links: number }>> {
  return cached(`list_min${MIN_LINKS}`, async () => {
    const rows = await sparql(
      `SELECT ?film (MAX(?l) AS ?links) WHERE { ?film wdt:P4947 ?tmdb; wikibase:sitelinks ?l. FILTER(?l >= ${MIN_LINKS}) } GROUP BY ?film`,
    );
    return rows.map(r => ({ qid: r.film!.value.split('/').pop()!, links: Number(r.links?.value ?? 0) }));
  });
}

// ---------- Step 2: details by id ----------

interface Details {
  qid: string;
  title: string;
  date: string;
  runtime: string | null;
  tmdbId: string | null;
  genres: string[];
  directors: string[];
}

async function fetchDetails(qids: string[]): Promise<Details[]> {
  const values = qids.map(q => `wd:${q}`).join(' ');
  try {
    const mainRows = await sparql(`
SELECT ?film (COALESCE(SAMPLE(?titleEn), SAMPLE(?titleMul)) AS ?t) (MIN(?date) AS ?d) (SAMPLE(?dur) AS ?runtime)
       (SAMPLE(?tmdb) AS ?tmdbId) (GROUP_CONCAT(DISTINCT ?gl; separator="|") AS ?genres)
WHERE {
  VALUES ?film { ${values} }
  ?film wdt:P4947 ?tmdb.
  # English title, else the multilingual ("mul") label Wikidata now uses for names shared by many languages.
  OPTIONAL { ?film rdfs:label ?titleEn. FILTER(LANG(?titleEn) = "en") }
  OPTIONAL { ?film rdfs:label ?titleMul. FILTER(LANG(?titleMul) = "mul") }
  OPTIONAL { ?film wdt:P577 ?date }
  OPTIONAL { ?film wdt:P2047 ?dur }
  OPTIONAL { ?film wdt:P136 ?g. ?g rdfs:label ?gl. FILTER(LANG(?gl) IN ("en", "mul")) }
} GROUP BY ?film`);
    // Directors separately: combining them with genres in one query loses values.
    const dirs = await sparql(`
SELECT ?film (GROUP_CONCAT(DISTINCT ?name; separator="|") AS ?directors) WHERE {
  VALUES ?film { ${values} }
  ?film wdt:P57 ?dir.
  # Many people's names are now only under "mul" (e.g. Christopher Nolan); prefer English when present.
  OPTIONAL { ?dir rdfs:label ?en. FILTER(LANG(?en) = "en") }
  OPTIONAL { ?dir rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
  BIND(COALESCE(?en, ?mul) AS ?name)
  FILTER(BOUND(?name))
} GROUP BY ?film`);
    const directors = new Map(dirs.map(b => [b.film!.value, (b.directors?.value ?? '').split('|').filter(Boolean)]));
    return mainRows.map(b => ({
      qid: b.film!.value.split('/').pop()!,
      title: b.t?.value ?? '',
      date: b.d?.value ?? '',
      runtime: b.runtime?.value ?? null,
      tmdbId: b.tmdbId?.value ?? null,
      genres: (b.genres?.value ?? '').split('|').filter(Boolean),
      directors: directors.get(b.film!.value) ?? [],
    }));
  } catch (e) {
    if (!(e instanceof TooSlow) || qids.length <= 25) throw e;
    const mid = Math.ceil(qids.length / 2);
    console.log(`  batch of ${qids.length} too slow, splitting`);
    return [...(await fetchDetails(qids.slice(0, mid))), ...(await fetchDetails(qids.slice(mid)))];
  }
}

/**
 * What kind of film each one is ("animated feature film", "documentary film", …). Wikidata often
 * records animation as the film's type rather than its genre, so these labels feed the genre mapping too.
 * Its own small query (and cache), so batches already downloaded stay valid.
 */
async function fetchTypes(qids: string[]): Promise<Record<string, string[]>> {
  const rows = await sparql(`
SELECT ?film (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types) WHERE {
  VALUES ?film { ${qids.map(q => `wd:${q}`).join(' ')} }
  ?film wdt:P31 ?ty. ?ty rdfs:label ?tl. FILTER(LANG(?tl) IN ("en", "mul"))
} GROUP BY ?film`);
  return Object.fromEntries(rows.map(b => [b.film!.value.split('/').pop()!, (b.types?.value ?? '').split('|').filter(Boolean)]));
}

/** Wikidata durations are minutes almost always; a few are in seconds. */
function parseRuntime(v: string | null): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n < 1000) return Math.round(n);
  const minutes = Math.round(n / 60);
  return minutes > 0 && minutes < 1000 ? minutes : 0;
}

async function main() {
  mkdirSync(CACHE_DIR, { recursive: true });
  const t0 = Date.now();
  console.log(`Step 1/2: listing films with a TMDB id and ≥${MIN_LINKS} Wikipedia editions…`);
  const list = await listFilms();
  // Extra headroom: a few films have no English title or date and get dropped below.
  const top = [...list].sort((a, b) => b.links - a.links || a.qid.localeCompare(b.qid)).slice(0, Math.ceil(TARGET * 1.05));
  const popularity = new Map(top.map(f => [f.qid, f.links]));
  console.log(`  ${list.length} films found; fetching details for the top ${top.length}`);

  console.log('Step 2/2: fetching details…');
  const batches: string[][] = [];
  for (let i = 0; i < top.length; i += BATCH) batches.push(top.slice(i, i + BATCH).map(f => f.qid));
  const details: Details[] = [];
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < batches.length) {
      const i = next++;
      const qids = batches[i]!;
      const batch = await cached(`v2_details_${i}_${qids[0]}_${qids.length}`, () => fetchDetails(qids));
      const types = await cached(`v2_types_${i}_${qids[0]}_${qids.length}`, () => fetchTypes(qids));
      for (const d of batch) d.genres = [...d.genres, ...(types[d.qid] ?? [])];
      details.push(...batch);
      done++;
      if (done % 5 === 0 || done === batches.length) {
        console.log(`  ${done}/${batches.length} batches  (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
      }
    }
  }
  await Promise.all([worker(), worker()]); // two at a time: within Wikidata's fair-use limits

  const thisYear = new Date().getUTCFullYear();
  const films: ImportFilm[] = details
    .map(d => ({ d, year: Number(d.date.slice(0, 4)) }))
    .filter(({ d, year }) => d.title && !/^Q\d+$/.test(d.title) && year >= 1874 && year <= thisYear)
    .sort((a, b) => (popularity.get(b.d.qid) ?? 0) - (popularity.get(a.d.qid) ?? 0) || a.d.title.localeCompare(b.d.title))
    .slice(0, TARGET)
    .map(({ d, year }) => {
      const tmdb = Number.parseInt(d.tmdbId ?? '', 10);
      return {
        id: `wd-${d.qid}`,
        title: d.title.trim().slice(0, 300),
        year,
        runtime: parseRuntime(d.runtime),
        director: d.directors.slice(0, 2).join(', '),
        genres: mapGenres(d.genres),
        tmdbId: Number.isInteger(tmdb) && tmdb > 0 ? tmdb : null,
        popularity: popularity.get(d.qid) ?? 0,
      };
    });

  const dbPath = args['db-path'] ?? process.env.DB_PATH ?? fileURLToPath(new URL('../data/cineshelf.db', import.meta.url));
  const db = openDatabase(dbPath);
  catalogQueries(db).importFilms(films, {
    source: 'wikidata',
    imported_at: new Date().toISOString(),
    min_links: String(MIN_LINKS),
    film_count: String(films.length),
  });
  db.close();
  const withGenres = films.filter(f => f.genres.length).length;
  const withDirector = films.filter(f => f.director).length;
  console.log(
    `Done in ${((Date.now() - t0) / 60000).toFixed(1)} min: ${films.length} films saved. ${withGenres} with genres, ${withDirector} with a director.`,
  );
  if (films.length < TARGET) console.log(`Fewer than ${TARGET}: run again with a lower --min-links to include lesser-known films.`);
}

await main();
