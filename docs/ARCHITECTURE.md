<!-- CineShelf · AI-assisted text: drafted with Claude (Anthropic) via Claude Code, Nov 2026, from my requirements. See README › "AI use and sources". -->

# CineShelf architecture

CineShelf has two parts: a **React Native app** and a small **account and catalog server** that runs on your own computer. They talk over HTTP with JSON. The server keeps everything in one SQLite file and gets its film and TV data from Wikidata and TMDB.

```mermaid
flowchart LR
  subgraph Phone["Phone: React Native 0.88 (Hermes, New Architecture)"]
    UI["Screens<br/>src/screens"] --> Stores["Zustand stores"]
    Stores --> MMKV[("MMKV, AES-256<br/>one database per account")]
    Stores --> Keychain[("Keychain / Keystore<br/>session token, database keys")]
  end
  subgraph PC["Your computer: Node.js 24"]
    API["HTTP API<br/>server/app.ts"] --> DB[("SQLite<br/>server/data/cineshelf.db")]
    Import["Import scripts<br/>server/import"] --> DB
  end
  Stores -- "HTTP(S), JSON, Bearer token" --> API
  Import -- "SPARQL" --> Wikidata[(Wikidata)]
  Import -- "REST" --> TMDB[(TMDB)]
  API -- "REST, on demand" --> TMDB
  UI -- "poster images" --> CDN[(image.tmdb.org)]
```

## Code map

| Path | What it does |
| --- | --- |
| `src/App.tsx` | Sign-in gate, bottom tabs (Profile, Search, My list, Stats), native stack, deep links |
| `src/screens/` | One file per screen |
| `src/store/` | `collectionLogic.ts` holds every list rule as a pure function; `useCollection.ts` is the store that saves your lists |
| `src/auth/` | Sign-in rules, the API client, Keychain/Keystore storage, the session store |
| `src/catalog/` | Catalog rules (sort orders, search folding, series years) and the catalog API client |
| `src/profile/` | Profile rules and the profile store |
| `src/ui/` | Theme, colour palettes, shared components, the cinema-run scene and its avatar |
| `server/app.ts` | HTTP routes, input checks, rate limits |
| `server/db.ts` | SQLite connection, migrations, account queries |
| `server/security.ts` | Password hashing, session tokens, the rate limiter |
| `server/catalog.ts`, `server/tmdb.ts` | Catalog queries, and the TMDB client |
| `server/import/` | Builds the catalog from Wikidata and fetches TMDB details |
| `android/`, `ios/` | The native projects, from the React Native template |

## Design decisions

**Rules are pure functions; stores stay thin.** Everything the app decides (adding to a list, sorting, statistics, upgrading saved data) lives in `*Logic.ts` files, as functions that take a state and return a new one. The stores only call them. That keeps every rule testable without a phone or an emulator.

**Some rules are shared with the server.** `src/auth/authLogic.ts`, `src/profile/profileLogic.ts`, `src/catalog/catalogLogic.ts`, `src/data/types.ts` and `src/ui/palette.ts` run both in the app (Hermes) and on the server (Node runs the TypeScript directly). The phone and the server therefore check passwords the same way and agree on genres and sort orders. These files import nothing, which is what lets both sides load them.

**An own server with SQLite instead of a hosted backend.** Accounts and the catalog live in one file on your computer, through Node's built-in `node:sqlite`, with no dependencies. Nothing is shared with a third party, and a backup is a file copy. The cost is that you host it, and HTTPS is your job: release builds refuse a plain `http://` server address.

**The catalog is imported, not fetched live.** 30,000 films and 10,000 TV series are imported once from Wikidata. Search, filters and sorting are then fast SQL queries that don't depend on Wikidata's limits. TMDB details (posters, overviews, seasons) are fetched in bulk by `npm run import:posters` and kept for 180 days; a title opened before that is fetched on demand.

**Films and series share one table.** A `kind` column tells them apart. TMDB numbers films and TV shows separately (film 603 is *The Matrix*; TV show 603 is a different title), so the TMDB cache is keyed by media type and id.

**Lists live on the phone.** Your lists are not on the server. They are in an encrypted MMKV database on the phone, one per account, and catalog titles you add are copied in full, so the lists work offline.

## Data

**Server.** Schema changes are numbered migrations in `server/db.ts`, run in order at start-up. `PRAGMA user_version` records how far a database has got, and a test upgrades an old database to check nothing is lost.

| Migration | Adds |
| --- | --- |
| 1 | `users`, `sessions` |
| 2 | `profiles`, with the photo stored as a BLOB |
| 3 | `films`, `film_genres`, `tmdb_cache`, `catalog_meta` |
| 4 | TV series: `kind` and the series columns; the TMDB cache keyed by (media, id) |
| 5 | TMDB's last air year, to tell a revived show from a finished one |

**Phone.** The lists are saved by Zustand's `persist`, with a version number and a `migrate` step: version 2 added the saved copies of catalog titles, version 3 added `kind`. Appearance (colour theme, sort orders, filters) is kept in a separate, unencrypted preferences file, because it isn't private.

## Security

- **Passwords:** scrypt (N = 2^15, r = 8, p = 1) with a random 16-byte salt. The database never holds a password.
- **Sessions:** each sign-in gets a random 256-bit token. The server stores only its SHA-256, so a copied database can't be used to sign in. A session expires after 30 days without use and can be revoked on its own or together with all the others.
- **No account probing:** a failed sign-in gives the same message, in the same time, whether or not the email has an account.
- **Rate limits:** sign-in 10 per 15 minutes per email and 30 per network address; sign-up 10 an hour per address; password re-checks 10 per 15 minutes per account.
- **Requests:** JSON bodies are capped at 8 KB (photos have their own 1 MB limit), SQL goes through prepared statements only, and logs hold the method, path and status, never emails, passwords or tokens.
- **Phone:** the token is kept in the Keychain/Keystore, marked "this device only". Each account's lists are encrypted with AES-256 under a random key kept there too. While you're signed out, the navigator contains only the sign-in screen.

## How it works, step by step

**Signing in.** The sign-in screen checks the form with `authLogic.ts`, calls `POST /auth/signin` and stores the token in the Keychain/Keystore. The app then opens that account's encrypted lists and loads the profile. A `401` from the server at any point signs the app out.

**Searching.** The search waits until you've stopped typing for 300 ms, then calls `GET /films?kind=…&q=…`. Each request gets a number, and a reply to an older number is ignored, so results never arrive out of order. Scrolling loads the next 40. If the server can't be reached, Search shows the titles saved on the phone instead.

**Adding to a list.** A catalog title is copied into the phone's saved lists with its status. The built-in films and films you add yourself get their posters by matching title and year (`POST /films/match`).

**Posters.** When a page of results contains titles without TMDB details yet, the server answers straight away and fetches the details in the background, so the poster is there the next time.

## Event-driven parts

The app reacts to events rather than running in a loop:

- **Taps, typing and scrolling:** `onPress`, `onChangeText`, `onEndReached` for the next page, and pull-to-refresh.
- **Timers:** the 300 ms search pause, and the 40-second run to the cinema (`Animated`, on the native driver).
- **Store subscriptions:** when the session store signs out, the catalog caches and the profile clear themselves (`useAuth.subscribe`).
- **System events:** the cinema run follows the phone's *Reduce motion* setting through `AccessibilityInfo`'s `reduceMotionChanged` event.
- **Server:** Node's HTTP server handles each request as an event, and TMDB look-ups run in the background without holding up the reply.

## Interoperability

| Between | How |
| --- | --- |
| App and server | HTTP with JSON and a Bearer token; errors as `{error: {code, message}}` |
| Server and Wikidata | SPARQL queries over HTTPS, cached on disk; English labels, falling back to Wikidata's multilingual ones |
| Server and TMDB | The REST API (v3) with a read token that never leaves the server; the app only ever gets `https://image.tmdb.org/` image addresses |
| JavaScript and native code | JSI and native modules: MMKV (C++, through Nitro), Keychain/Keystore, the photo picker, SVG |
| App code and server code | The shared rule files run unchanged in Hermes and in Node |
