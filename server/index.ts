// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:http, node:url.
// CineShelf account server: `npm run server`. Stores accounts in a SQLite file on this computer.
//   PORT     default 4000
//   HOST     default 127.0.0.1 (this PC only). Use 0.0.0.0 to let a phone on your Wi-Fi connect.
//   DB_PATH  default server/data/cineshelf.db
//   TMDB_READ_TOKEN or TMDB_API_KEY  (in server/.env, never committed) — enables film posters
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { catalogQueries } from './catalog.ts';
import { openDatabase, queries } from './db.ts';
import { createTmdb } from './tmdb.ts';

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? '127.0.0.1';
const dbPath = process.env.DB_PATH ?? fileURLToPath(new URL('./data/cineshelf.db', import.meta.url));

const db = openDatabase(dbPath);
const q = queries(db);
const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`);

const catalog = catalogQueries(db);
const tmdb = createTmdb({ readToken: process.env.TMDB_READ_TOKEN, apiKey: process.env.TMDB_API_KEY });

const server = createServer(createApp(q, { log, catalog, tmdb }));
server.requestTimeout = 10_000;
server.headersTimeout = 10_000;

server.listen(port, host, () => {
  const info = catalog.info();
  log(`CineShelf server on http://${host}:${port}  (database: ${dbPath})`);
  log(`Catalog: ${info.films} films and ${info.series} TV series, ${info.posters} with posters. Posters from TMDB: ${tmdb.configured ? 'on' : 'off (set TMDB_READ_TOKEN in server/.env)'}`);
});

// Remove expired sessions hourly.
setInterval(() => q.deleteExpiredSessions(new Date()), 60 * 60_000).unref();

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
