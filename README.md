# CineShelf

A personal movie collection app — **To-Watch** and **Watched** lists, genres, star ratings, notes and stats — built with **React Native 0.88.1**, **React 19.3** and the **Hermes** engine (New Architecture).

**Search** browses a catalog of **30,000 films** and **10,000 TV series** (from Wikidata, with posters from TMDB) that lives in your own SQLite database, sortable A–Z, by year, popularity, runtime or number of seasons. 30 films are also built into the app so it works offline, and you can add any other movie yourself. Your lists are saved on the phone, encrypted per account. Signing in uses a small account server with a SQLite database that runs on your own computer (`server/`).

## What's included

| Path | What it is |
| --- | --- |
| `src/data/seedMovies.ts` | Built-in test database (30 films) + demo list entries for first launch |
| `src/data/types.ts` | `Movie`, `CollectionEntry`, genres |
| `src/store/collectionLogic.ts` | Pure functions: add/move/remove, ratings, notes, add custom movie with validation, search, genre counts, stats |
| `src/store/collectionLogic.test.ts` | 12 unit tests (Vitest) |
| `src/store/useCollection.ts` | Zustand store persisted with MMKV (C++ storage called through JSI) |
| `src/screens/` | Library, Search, Genres & stats, Movie detail, Add movie |
| `src/ui/` | Theme (light/dark), MovieCard, Stars, Chip, Button, Segmented |
| `src/App.tsx` | Sign-in gate, bottom tabs + native stack, deep links (`cineshelf://movie/seed-006`) |
| `src/auth/` | Sign-in/sign-up rules (`authLogic.ts`, tested), API client, Keychain/Keystore storage, auth store |
| `src/ui/CinemaRun.tsx` | The evening scene: your avatar runs to the cinema (40 s), with its ↻ restart button |
| `src/ui/Runner.tsx` | The avatar (SVG, drawn after your photo) with jointed knees/elbows; the run cycle's angles are in `cinemaRunLogic.ts` (tested) |
| `src/catalog/` | Catalog rules shared with the server (`catalogLogic.ts`: sort orders, title sort keys, search folding — tested) and the API client |
| `server/catalog.ts`, `server/tmdb.ts` | Film and TV catalog queries (search, genre filter, sorting, paging) and the TMDB lookup (posters, series seasons/episodes) |
| `server/import/` | `wikidata.ts` builds the films, `wikidata-series.ts` the TV series (both via `wikidataClient.ts`), `posters.ts` fetches posters; `genreMap.ts` maps Wikidata genres (tested) |
| `src/ui/palette.ts` | Color themes, poster gradients and WCAG contrast math (tested: every theme passes AA) |
| `src/profile/` | Profile rules (`profileLogic.ts`, shared with the server, tested) and the profile store |
| `src/screens/ProfileScreen.tsx` | Photo, name, location, bio, favorite genres, color theme, account details, sign out |
| `server/` | Account server: Node.js + built-in SQLite (`node:sqlite`), no dependencies. HTTP tests in `app.test.ts` |

## Run it

This repository is the complete app: the React Native code (`src/`), the native Android and iOS projects (`android/`, `ios/`), and the account + catalog server (`server/`). You need Node 24+, Android Studio (Android SDK + an emulator, or a phone with USB debugging), and for iOS a Mac with Xcode.

```bash
npm install
cp .env.example .env              # API_URL: where the app finds the server (see "Accounts" below)
cp server/.env.example server/.env  # optional: TMDB key for film posters (see "The film catalog")

# Once: build the catalog (films ~5 min, TV series ~12 min) and fetch posters (~20 min, needs the TMDB key)
npm run import:films -- --target 30000
npm run import:series -- --target 10000
npm run import:posters

# Start (three terminals)
npm run server                    # account + catalog server on http://127.0.0.1:4000
npm start                         # Metro bundler
npm run android                   # or, on a Mac: cd ios && bundle install && bundle exec pod install && cd .. && npm run ios
```

On the Android emulator, also run `adb reverse tcp:4000 tcp:4000` once per boot so the app can reach the server.

Checks before every commit: `npm run typecheck`, `npm test`, `npm run lint`. CI runs the same on every pull request and every push to `main` (`.github/workflows/ci.yml`). How branches, pull requests and releases work: [CONTRIBUTING.md](CONTRIBUTING.md); what changed in each version: [CHANGELOG.md](CHANGELOG.md). How it fits together and how it's tested: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/TESTING.md](docs/TESTING.md).

To confirm Hermes is running, evaluate `typeof HermesInternal` in React Native DevTools (press `j` in the Metro terminal): it should be `"object"`.

## Accounts and security

CineShelf requires signing in with an email and password. Accounts live in a SQLite file on your computer (`server/data/cineshelf.db`, git-ignored), served by `npm run server`. It needs Node 24+ and installs nothing; Node's built-in SQLite prints no warnings with the provided script.

**Connecting the app** — set `API_URL` in the native project's `.env`, then restart Metro with `npm start -- --reset-cache`:

| Where the app runs | `API_URL` | Also do |
| --- | --- | --- |
| Android emulator | `http://127.0.0.1:4000` | `adb reverse tcp:4000 tcp:4000` (once per emulator boot) |
| Phone on the same Wi-Fi | `http://<your PC's IP>:4000`, e.g. `http://192.168.1.20:4000` | Start the server with `HOST=0.0.0.0` and allow Node through Windows Firewall (private networks) |
| Anyone else / over the internet | `https://…` | Put the server behind HTTPS (e.g. a reverse proxy with a certificate). Release builds refuse `http://`. |

Plain `http://` is accepted only in development builds and only for addresses on your PC or home network (localhost, 127.x, 10.x, 172.16–31.x, 192.168.x).

**What protects the data**

- Passwords are hashed with scrypt (random salt per account); the database never contains a password.
- Sign-in gives the phone a random 256-bit session token. The database stores only its SHA-256, so a copied database file can't be used to sign in. Sessions expire after 30 days without use; **Sign out** revokes the session on the server.
- On the phone the token lives in the iOS Keychain / Android Keystore (`src/auth/secureStorage.ts`), marked "this device only" so it isn't copied into backups.
- Each account's lists live in their own MMKV database encrypted with AES-256; the random key is per account and kept in the Keychain/Keystore. Another account on the same phone can't read them.
- While signed out, the app's navigator only contains the sign-in screen, so nothing with your lists can render and deep links can't reach one.
- Failed sign-ins don't reveal whether an email is registered (same message and same timing). Sign-in attempts are rate-limited per account and per device address. Passwords: 8–72 characters with a letter and a number, checked on both the phone and the server.
- All SQL uses bound parameters; request bodies are capped at 8 KB; the server logs method, path and status only — never emails, passwords or tokens.
- The app opens with your saved session even if the server is off, and re-checks it with the server at each launch; a revoked or expired session signs you out.

Not included yet: password reset and email verification (there's no mail server), and HTTPS for the server itself.

## The film and TV catalog

**Search** shows the catalog on your server: 30,000 of the best-known films (by how many Wikipedia language editions cover them), from 1890s silents to this year's releases. Type to search titles and directors (accents and case don't matter, every word must match), filter by genre, and sort by **Most popular, Title A–Z / Z–A, Newest / Oldest, Longest / Shortest**. Results load 40 at a time as you scroll. Your lists (**My list**) can be sorted the same way, plus **Highest rated** for watched titles; the app remembers your choice.

**TV series** — the **Films | TV series** switch at the top of Search browses 10,000 of the best-known series. Each shows its run (**2008–2013**, or **2019–** while it's still on), seasons, episodes, episode length, network and creators; search matches titles and creators, and there's a **Most seasons** sort. Award ceremonies, song contests, sports, news, talk and game shows are left out on import. Series go in the same To-Watch / Watched lists as films; **My list** has an **All / Films / TV series** filter, and Stats counts a watched series as episodes × episode length. Adding a title by hand is for films only.

Titles you add to a list are saved on the phone, so your lists still work when the server is off; Search then falls back to the titles on your phone.

**Where it comes from**

- `npm run import:films` builds the catalog from [Wikidata](https://www.wikidata.org) (CC0, free to store). One query lists every film with a TMDB id and its popularity, then details are fetched by id in batches; everything is cached in `server/data/wikidata/`, so re-runs are quick. `--target 40000` (or a lower `--min-links`) imports more.
- `npm run import:series` does the same for TV series (Wikidata items with a TMDB TV id). Each import replaces only its own kind, so re-running one never touches the other.
- **Posters** come from [TMDB](https://www.themoviedb.org). Their API is free for personal apps:
  1. Create an account at themoviedb.org → **Settings → API** → request a key (choose personal / non-commercial).
  2. Copy `server/.env.example` to `server/.env` and paste the **API Read Access Token** after `TMDB_READ_TOKEN=`.
  3. Run `npm run import:posters` (~20 min for 40,000 films and series, resumable), and restart `npm run server`.
  The key stays on your server and is never sent to the phone. Without it, titles show their colored letter tile. Titles browsed before the bulk run get their posters fetched on demand. Details are refreshed after 180 days, as TMDB asks. For series, TMDB also fills in seasons, episodes, episode length, network and whether the show has ended. TMDB numbers films and TV shows separately (movie 603 is *The Matrix*, TV show 603 is something else), so its cache is keyed by both.
- The 30 built-in films and films you add yourself get the matching catalog poster by title and year.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Your profile

The **Profile** tab, bottom-left (your photo is its icon), holds:

- **Photo** — tap it to choose from your library, take one with the camera, or remove it. The app shrinks it to 512 × 512 before uploading; the server accepts JPEG, PNG or WebP up to 1 MB and checks the file's real bytes, not just its name. Photos are stored inside the SQLite database and only served to the signed-in owner.
- **Display name, location, bio** (40 / 60 / 160 characters) and up to **5 favorite genres**.
- **Color theme** — Sunset, Ocean, Lagoon, Grape or Rose. It applies instantly across the app and follows your account to other devices.
- **Account** — your email and "member since" date, plus **Sign out**.
- Your stats (watched, to-watch, hours, average rating).

Profile rules live in `src/profile/profileLogic.ts` and are used by both the app and the server, so they always agree.

## Colors

Every movie gets its own poster gradient (stable per movie), and buttons, the profile header, the sign-in logo and the cinema use your theme's two-tone gradient. All theme colors are tested for WCAG AA contrast (4.5:1) in light and dark mode (`src/ui/palette.test.ts`). Gradients use React Native's built-in `backgroundImage: 'linear-gradient(…)'` (New Architecture), so no extra library.

## The run to the cinema

Once you're signed in and the app has loaded, your avatar — drawn after your photo: short buzz cut, beard greying at the chin, tinted rectangular glasses, black shirt with the white "0" print, silver chain — starts in the bottom-left corner (just above the tabs) and runs to the cinema on the right, taking 40 seconds. It has human proportions and real joints: knees and elbows bend through a running cycle (push-off, knee drive, landing) with the arms pumping opposite the legs. To change the look, edit the colors in `RUNNER_LOOK` (`src/ui/palette.ts`) or the drawing in `src/ui/Runner.tsx`. On the way, evening falls and stars come out, the marquee bulbs chase, a glowing trail shows the distance covered, the door opens as they arrive, they step inside, and the sign flips to **SHOWTIME** with a few sparkles. The run starts and ends gently instead of at a robotic constant speed.

The **↻** button next to it restarts the run. With "Reduce motion" turned on, the character glides without running legs, dust or blinking lights. Screen readers hear a countdown ("…12 seconds to go"). All timings live in `src/ui/cinemaRunLogic.ts`; every animation runs on the native driver, so it stays smooth while the app is busy.

## App icon

A clapperboard with a golden play button resting on a shelf, on the Sunset gradient. The artwork is defined once in `scripts/icons/make-icon-svgs.mjs` (SVGs in `assets/brand/`); one command renders every size into the native project — Android adaptive icon (with the Android 13 themed/monochrome layer), legacy square and round icons, the iOS 1024 px icon, and 512 px / 1024 px store icons:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/icons/build-icons.ps1 -NativeDir .
```

It uses Microsoft Edge (headless) and .NET's System.Drawing, so nothing extra is installed. Rebuild the app afterwards (`npm run android`) to see the new icon.

## The built-in movie database

`src/data/seedMovies.ts` contains 30 well-known films (1942–2024) across 15 genres, each with title, year, genres, director, runtime and a one-line overview. On first launch, six of them are pre-placed in your lists so the screens aren't empty; **Genres & stats → Reset to demo data** brings that back at any time.

## Adding more movies

Three ways, depending on what you want:

1. **From the catalog:** Search → tap **+ To-Watch**, or open a movie and choose **To-Watch** / **Watched**.
2. **Your own movie, in the app:** tap **+** in the header (or search for a title and tap **Add "…" yourself**). Fill in title, year and at least one genre; director, runtime and overview are optional. The app rejects duplicates (case- and accent-insensitive) and invalid years. Custom movies are stored on the device, show an "Added by you" badge, and can be deleted from their detail screen.
3. **Grow the built-in database:** append entries to `SEED_MOVIES` in `src/data/seedMovies.ts` with a new `id` (`seed-031`, …). The unit tests check ids are unique and genres are valid.

For a full real-world catalog with posters, connect the TMDB API later through your own backend (see the build plan's Interoperability and Authentication sections) — never put the API key in the app.

## AI use and sources

The assignment brief allows generative AI for the code, as long as it is acknowledged and referenced; it does not allow it for the video. This section is that acknowledgement.

**AI assistance.** Most of the source code, tests, configuration and documentation in this repository were generated with the AI coding assistant **Claude** (Anthropic), used through **Claude Code**, on 2–4 November 2026. Every source file says so in its header comment, together with the third-party libraries that file uses; the CI workflow, pull request template, `CONTRIBUTING.md`, `CHANGELOG.md` and the guides in `docs/` were drafted the same way. Commits made with the assistant carry a `Co-Authored-By: Claude` line. The AI worked from my requirements and feedback and ran the tests and the app on my machine.

**My part** *(review and complete this list before submitting — it must be accurate)*:

- Defined what the app should do and changed direction as it developed: accounts and security, a self-hosted SQLite database (instead of Supabase or Docker), a 20,000–30,000-film catalog with posters, sorting, the profile, the cinema animation and its avatar, the tab order, the app icon, a TV series section.
- Made the design choices offered along the way (e.g. Wikidata + TMDB with the key kept on the server; the catalog stored on my server rather than bundled in the app).
- Set up the tools: Android Studio SDK and emulator, the TMDB API key, the local server.
- Tested the app on the Android emulator and reported problems and wanted changes (e.g. "make it more human", the poster boxes, the tab order).
- Provided my own photos for the profile picture and as the reference for the runner avatar.

**Not written by me or the AI:** the native shells in `android/` and `ios/` were generated by the React Native CLI template (`npx @react-native-community/cli init`, MIT) and are marked as such; the app icon artwork (`assets/brand/`) was drawn as code by the AI.

**Third-party software** (all used as published packages; licences from each package's metadata):

| Package | Licence | Used for |
| --- | --- | --- |
| react, react-native 0.88.1 | MIT | UI framework, Hermes engine |
| @react-navigation/native, native-stack, bottom-tabs | MIT | Screens and tabs |
| zustand | MIT | App state stores |
| react-native-mmkv, react-native-nitro-modules | MIT | Encrypted on-device storage (C++ via JSI) |
| react-native-keychain | MIT | iOS Keychain / Android Keystore (session token, database keys) |
| react-native-get-random-values | MIT | Secure random numbers for encryption keys |
| react-native-image-picker | MIT | Choosing / taking the profile photo |
| react-native-svg | MIT | Drawing the runner avatar |
| react-native-safe-area-context, react-native-screens | MIT | Layout around notches, native screens |
| react-native-dotenv | MIT | Reading `API_URL` from `.env` |
| Node.js 24 (`node:http`, `node:crypto`, `node:sqlite`) | MIT (SQLite: public domain) | The account + catalog server |
| vitest, typescript (Apache-2.0), eslint, prettier | MIT | Tests, type checking, linting |

**Data and web services:** film and TV series data from [Wikidata](https://www.wikidata.org) (CC0, queried through the Wikidata Query Service); posters, overviews and series details from [TMDB](https://www.themoviedb.org) — *This product uses the TMDB API but is not endorsed or certified by TMDB.*

## Working on it with Claude Code

`CLAUDE.md` tells Claude Code the stack, commands and conventions. Good first prompts:

- "Add swipe-to-mark-watched on Library rows using react-native-gesture-handler."
- "Add an Export button that shares my lists as JSON."
- "Add a TMDB search provider behind an interface so seed and TMDB results can be merged."
