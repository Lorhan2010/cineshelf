// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:url, node:util.
// Looks up every catalog film on TMDB once (poster, overview, director, runtime): `npm run import:posters`
// Needs TMDB_READ_TOKEN (or TMDB_API_KEY) in server/.env. Safe to stop and re-run: it only fetches
// films with no cached details (or details older than 180 days), most popular first.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { catalogQueries } from '../catalog.ts';
import { openDatabase } from '../db.ts';
import { createTmdb } from '../tmdb.ts';

const { values: args } = parseArgs({ options: { limit: { type: 'string', default: '1000000' }, 'db-path': { type: 'string' } } }); // default: all films

const tmdb = createTmdb({ readToken: process.env.TMDB_READ_TOKEN, apiKey: process.env.TMDB_API_KEY, maxConcurrent: 6 });
if (!tmdb.configured) {
  console.error('No TMDB key. Create server/.env containing:\n  TMDB_READ_TOKEN=<your "API Read Access Token" from themoviedb.org/settings/api>');
  process.exit(1);
}
const status = await tmdb.check();
if (status !== 'ok') {
  console.error(status === 'unauthorized' ? 'TMDB rejected the key in server/.env. Check that it was copied completely.' : 'Could not reach TMDB. Check your internet connection.');
  process.exit(1);
}

const dbPath = args['db-path'] ?? process.env.DB_PATH ?? fileURLToPath(new URL('../data/cineshelf.db', import.meta.url));
const db = openDatabase(dbPath);
const catalog = catalogQueries(db);
const ids = catalog.staleTmdb(new Date(), Number(args.limit));
console.log(`Looking up ${ids.length} titles on TMDB (films and TV series)…`);

let done = 0;
let posters = 0;
let failed = 0;
const started = Date.now();
// The client allows 6 requests at a time; feed it in chunks so progress is reported steadily.
for (let i = 0; i < ids.length; i += 120) {
  const chunk = ids.slice(i, i + 120);
  await Promise.all(
    chunk.map(async ({ media, tmdbId }) => {
      const details = await tmdb.details(media, tmdbId);
      if (details) {
        catalog.saveTmdb(media, tmdbId, details, new Date());
        if (details.posterPath) posters++;
      } else failed++;
      done++;
    }),
  );
  const rate = done / ((Date.now() - started) / 1000);
  const left = Math.round((ids.length - done) / Math.max(rate, 1));
  console.log(`  ${done}/${ids.length}  (${posters} posters, ${failed} to retry later)  ~${Math.ceil(left / 60)} min left`);
}
const info = catalog.info();
db.close();
console.log(`Done. ${info.posters} of ${info.films + info.series} titles (${info.films} films, ${info.series} series) now have a poster.${failed ? ` ${failed} lookups failed; run again to retry them.` : ''}`);
