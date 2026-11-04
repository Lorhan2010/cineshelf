// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:url, node:util. Data: Wikidata Query Service (CC0).
//
// Builds the TV-series part of the catalog from Wikidata: `npm run import:series`
//   --target 10000   how many series to keep (the best-known ones, by number of Wikipedia editions)
//   --min-links 5    only consider series with at least this many Wikipedia language editions
// Same two steps as the film import (list by popularity, then details by id), cached in
// server/data/wikidata/series_*.json. Films in the catalog are not touched.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catalogQueries, type ImportFilm } from '../catalog.ts';
import { openDatabase } from '../db.ts';
import { mapGenres } from './genreMap.ts';
import { TooSlow, cached, inParallel, parseRuntime, qidOf, sparql } from './wikidataClient.ts';

const { values: args } = parseArgs({
  options: {
    target: { type: 'string', default: '10000' },
    'min-links': { type: 'string', default: '5' },
    'db-path': { type: 'string' },
  },
});
const TARGET = Number(args.target);
const MIN_LINKS = Number(args['min-links']);
const BATCH = 250;

// Things that have a TMDB TV id but are one-off broadcasts or formats, not series to follow.
const NOT_A_SERIES = /award|ceremony|festival|song contest|sporting event|sports event|sports season|season of|news|newscast|talk show|game show|television special|telethon|parade|concert|pageant|election/i;
// A TV film or film series that also has a TMDB TV id is a film, unless Wikidata calls it a series too.
const FILM_TYPE = /\bfilm\b/i;
const SERIES_TYPE = /television series|television serial|miniseries|web series|sitcom|soap opera|telenovela|docuseries/i;
const isFilmType = (types: readonly string[]) => types.some(t => FILM_TYPE.test(t)) && !types.some(t => SERIES_TYPE.test(t));
// Yearly song contests (Eurovision and the like). Talent shows such as X Factor stay: Wikidata
// types those as television series or plain "competition".
const CONTEST_TITLE = /\b(song|dance) contest\b|\beurovision\b/i;
const isContest = (title: string, types: readonly string[]) =>
  CONTEST_TITLE.test(title) || (types.some(t => /music competition/i.test(t)) && !types.some(t => SERIES_TYPE.test(t)));

interface SeriesDetails {
  qid: string;
  title: string;
  start: string;
  end: string;
  tmdbId: string | null;
  seasons: number;
  episodes: number;
  runtime: number;
  genres: string[];
  types: string[];
  creators: string[];
  networks: string[];
}

async function listSeries(): Promise<Array<{ qid: string; links: number }>> {
  return cached(`series_list_min${MIN_LINKS}`, async () => {
    const rows = await sparql(
      `SELECT ?s (MAX(?l) AS ?links) WHERE { ?s wdt:P4983 ?tmdb; wikibase:sitelinks ?l. FILTER(?l >= ${MIN_LINKS}) } GROUP BY ?s`,
    );
    return rows.map(r => ({ qid: qidOf(r.s!.value), links: Number(r.links?.value ?? 0) }));
  });
}

/** Names behind a property (genre, type, creator, network): English label, else Wikidata's multilingual one. */
async function labelsOf(values: string, prop: string): Promise<Map<string, string[]>> {
  const rows = await sparql(`
SELECT ?s (GROUP_CONCAT(DISTINCT ?name; separator="|") AS ?names) WHERE {
  VALUES ?s { ${values} }
  ?s wdt:${prop} ?x.
  OPTIONAL { ?x rdfs:label ?en. FILTER(LANG(?en) = "en") }
  OPTIONAL { ?x rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
  BIND(COALESCE(?en, ?mul) AS ?name)
  FILTER(BOUND(?name))
} GROUP BY ?s`);
  return new Map(rows.map(r => [qidOf(r.s!.value), (r.names?.value ?? '').split('|').filter(Boolean)]));
}

async function fetchBatch(qids: string[]): Promise<SeriesDetails[]> {
  const values = qids.map(q => `wd:${q}`).join(' ');
  try {
    const main = await sparql(`
SELECT ?s (COALESCE(SAMPLE(?en), SAMPLE(?mul)) AS ?t) (MIN(?start) AS ?d) (MIN(?pub) AS ?p) (MAX(?end) AS ?e) (SAMPLE(?tmdb) AS ?tmdbId)
WHERE {
  VALUES ?s { ${values} }
  ?s wdt:P4983 ?tmdb.
  OPTIONAL { ?s rdfs:label ?en. FILTER(LANG(?en) = "en") }
  OPTIONAL { ?s rdfs:label ?mul. FILTER(LANG(?mul) = "mul") }
  OPTIONAL { ?s wdt:P580 ?start }
  OPTIONAL { ?s wdt:P577 ?pub }
  OPTIONAL { ?s wdt:P582 ?end }
} GROUP BY ?s`);
    const extras = await sparql(`
SELECT ?s (MAX(?ns) AS ?seasons) (MAX(?ne) AS ?episodes) (SAMPLE(?dur) AS ?runtime) WHERE {
  VALUES ?s { ${values} }
  OPTIONAL { ?s wdt:P2437 ?ns } OPTIONAL { ?s wdt:P1113 ?ne } OPTIONAL { ?s wdt:P2047 ?dur }
} GROUP BY ?s`);
    // Separate small queries: combining many optional values in one query multiplies rows and times out.
    const genres = await labelsOf(values, 'P136');
    const types = await labelsOf(values, 'P31');
    const creators = await labelsOf(values, 'P170');
    const networks = await labelsOf(values, 'P449');
    const extra = new Map(extras.map(r => [qidOf(r.s!.value), r]));
    return main.map(r => {
      const qid = qidOf(r.s!.value);
      const x = extra.get(qid);
      return {
        qid,
        title: r.t?.value ?? '',
        start: r.d?.value ?? r.p?.value ?? '',
        end: r.e?.value ?? '',
        tmdbId: r.tmdbId?.value ?? null,
        seasons: Math.max(0, Math.round(Number(x?.seasons?.value ?? 0)) || 0),
        episodes: Math.max(0, Math.round(Number(x?.episodes?.value ?? 0)) || 0),
        runtime: parseRuntime(x?.runtime?.value),
        genres: genres.get(qid) ?? [],
        types: types.get(qid) ?? [],
        creators: creators.get(qid) ?? [],
        networks: networks.get(qid) ?? [],
      };
    });
  } catch (e) {
    if (!(e instanceof TooSlow) || qids.length <= 25) throw e;
    const mid = Math.ceil(qids.length / 2);
    console.log(`  batch of ${qids.length} too slow, splitting`);
    return [...(await fetchBatch(qids.slice(0, mid))), ...(await fetchBatch(qids.slice(mid)))];
  }
}

async function main() {
  const t0 = Date.now();
  console.log(`Step 1/2: listing TV series with a TMDB TV id and ≥${MIN_LINKS} Wikipedia editions…`);
  const list = await listSeries();
  // Headroom: some are award shows, news or have no usable title/date and are dropped below.
  const top = [...list].sort((a, b) => b.links - a.links || a.qid.localeCompare(b.qid)).slice(0, Math.ceil(TARGET * 1.2));
  const popularity = new Map(top.map(s => [s.qid, s.links]));
  console.log(`  ${list.length} series found; fetching details for the top ${top.length}`);

  console.log('Step 2/2: fetching details…');
  const batches: string[][] = [];
  for (let i = 0; i < top.length; i += BATCH) batches.push(top.slice(i, i + BATCH).map(s => s.qid));
  const details: SeriesDetails[] = [];
  let done = 0;
  await inParallel(batches, 2, async (qids, i) => {
    details.push(...(await cached(`series_details_${i}_${qids[0]}_${qids.length}`, () => fetchBatch(qids))));
    done++;
    if (done % 5 === 0 || done === batches.length) console.log(`  ${done}/${batches.length} batches  (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
  });

  const dbPath = args['db-path'] ?? process.env.DB_PATH ?? fileURLToPath(new URL('../data/cineshelf.db', import.meta.url));
  const db = openDatabase(dbPath);
  const catalog = catalogQueries(db);
  const films = catalog.ids('film');

  const thisYear = new Date().getUTCFullYear();
  const left = new Map<string, number>();
  const leaveOut = (reason: string) => {
    left.set(reason, (left.get(reason) ?? 0) + 1);
    return false;
  };
  const series: ImportFilm[] = details
    .map(d => ({ d, year: Number(d.start.slice(0, 4)), end: Number(d.end.slice(0, 4)) }))
    .filter(({ d, year }) => {
      if (!d.title || /^Q\d+$/.test(d.title)) return leaveOut('without a usable title');
      if (!(year >= 1928 && year <= thisYear)) return leaveOut('without a start date');
      if (d.types.some(t => NOT_A_SERIES.test(t))) return leaveOut('award, news, sports, talk or game shows');
      if (isContest(d.title, d.types)) return leaveOut('song contests');
      if (isFilmType(d.types)) return leaveOut('TV films');
      if (films.has(`wd-${d.qid}`)) return leaveOut('already in the catalog as films');
      return true;
    })
    .sort((a, b) => (popularity.get(b.d.qid) ?? 0) - (popularity.get(a.d.qid) ?? 0) || a.d.title.localeCompare(b.d.title))
    .slice(0, TARGET)
    .map(({ d, year, end }) => {
      const tmdb = Number.parseInt(d.tmdbId ?? '', 10);
      return {
        id: `wd-${d.qid}`,
        title: d.title.trim().slice(0, 300),
        year,
        // An end date in the future is a planned end; treat the show as still running.
        endYear: end >= year && end <= thisYear ? end : null,
        runtime: d.runtime,
        director: d.creators.slice(0, 2).join(', '),
        genres: mapGenres([...d.genres, ...d.types]),
        tmdbId: Number.isInteger(tmdb) && tmdb > 0 ? tmdb : null,
        popularity: popularity.get(d.qid) ?? 0,
        seasons: d.seasons,
        episodes: d.episodes,
        network: d.networks[0] ?? '',
      };
    });

  const { saved } = catalog.importFilms(
    series,
    { series_source: 'wikidata', series_imported_at: new Date().toISOString(), series_min_links: String(MIN_LINKS) },
    'series',
  );
  db.close();
  const withGenres = series.filter(s => s.genres.length).length;
  const withSeasons = series.filter(s => (s.seasons ?? 0) > 0).length;
  console.log(`Done in ${((Date.now() - t0) / 60000).toFixed(1)} min: ${saved} TV series saved, ${withGenres} with genres, ${withSeasons} with a season count.`);
  console.log(`Left out of the ${details.length} candidates: ${[...left].map(([reason, n]) => `${n} ${reason}`).join(', ') || 'none'}.`);
  if (saved < TARGET) console.log(`Fewer than ${TARGET}: run again with a lower --min-links to include lesser-known series.`);
}

await main();
