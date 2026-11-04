# CineShelf — notes for Claude Code

Personal movie collection app. React Native 0.88.1, React 19.3, Hermes, New Architecture, TypeScript strict.

## Commands
- `npm test` — Vitest: pure app logic (no RN runtime) + account-server HTTP tests
- `npm run typecheck` — `tsc` for the app and for `server/`
- `npm run server` — account + catalog server on http://127.0.0.1:4000 (SQLite file in `server/data/`)
- `npm run import:films -- --target 30000` — (re)build the film catalog from Wikidata (cached in `server/data/wikidata/`)
- `npm run import:series -- --target 10000` — (re)build the TV-series part of the catalog (films are left alone, and vice versa)
- `npm run import:posters` — fetch TMDB posters for films and series; needs `TMDB_READ_TOKEN` in `server/.env` (see `server/.env.example`)
- `powershell -ExecutionPolicy Bypass -File scripts/icons/build-icons.ps1 -NativeDir .` — regenerate all app icons from `scripts/icons/make-icon-svgs.mjs`
- `npm start` / `npm run android` / `npm run ios` — this repo is the whole app (android/ and ios/ included)
- `npm run lint` — ESLint (React Native rules); must have 0 errors

Run `npm run typecheck && npm test && npm run lint` before every commit (CI runs the same on every pull request and every push to `main`: `.github/workflows/ci.yml`).

## Architecture
- `src/data/` — types and the built-in seed catalog. Genres must come from `GENRES`.
- `src/store/collectionLogic.ts` — ALL business rules as pure functions returning new state. Add tests here for any new rule.
- `src/store/useCollection.ts` — Zustand store, persisted to MMKV. Actions only call logic functions; keep it thin.
- `src/auth/` — email/password auth against our own server. Rules (validation, error messages, API_URL checks) are pure in `authLogic.ts` with tests and shared with the server; tokens and per-account DB keys only ever go through `secureStorage.ts` (Keychain/Keystore). `API_URL` comes from the git-ignored `.env` via `@env`.
- `src/profile/` — `profileLogic.ts` (pure, tested, shared with the server) + `useProfile.ts` store (loads on sign-in, cleared on sign-out).
- `src/catalog/` — `catalogLogic.ts` (pure, tested, shared with the server: sort ids, `sortTitle`, search folding, TMDB image URLs) + `catalogApi.ts` (API client, browse cache, title-match poster links). Catalog film ids are Wikidata ids (`wd-Q…`); films added to lists are copied into `catalogMovies` so lists work offline.
- Films and TV series share the `films` table and the `Movie` type, told apart by `kind` (missing = film). For a series `runtimeMinutes` is one episode and `director` holds the creators; watch time is `watchMinutes()`. TMDB ids are per media type (movie 603 ≠ tv 603), so `tmdb_cache` is keyed by (media, tmdb_id). Series never title-match the built-in or hand-added films.
- Shared with the server = **leaf modules with no imports**: `src/auth/authLogic.ts`, `src/profile/profileLogic.ts`, `src/catalog/catalogLogic.ts`, `src/data/types.ts`, `src/ui/palette.ts`. Node loads them as-is, so pass dependencies in as arguments instead of importing.
- `server/` — Node 24 + built-in `node:sqlite`, run directly as TypeScript (type stripping): use `.ts` import extensions and erasable syntax only (no enums, namespaces or constructor parameter properties). Schema changes = append to `MIGRATIONS` in `db.ts`, never edit an applied one. SQL only via prepared statements.
- `src/screens/` — one file per screen; navigation types in `src/navigation/types.ts`.
- `src/ui/Runner.tsx` — the avatar (react-native-svg, jointed limbs); motion comes from `RUN_CYCLE` in `cinemaRunLogic.ts`, whose tests guard the anatomy (knees never bend backwards, far limbs half a stride behind).
- `src/ui/` — shared components and theme. Use `useTheme()` colors (incl. `t.gradient.*` for `backgroundImage`), never hard-coded colors in screens. New color pairs go in `palette.ts` and must pass the contrast tests in `palette.test.ts`.

## Conventions
- Every touchable gets `accessibilityRole` and a label; touch targets ≥ 44 pt.
- Bump the `persist` `version` in useCollection.ts and add a `migrate` when the stored shape changes.
- Conventional Commits (`feat(search): …`), small PRs, never push to `main` directly. Branches, reviews, tags and the changelog: see `CONTRIBUTING.md`.
- Never commit secrets (`.env`, `server/.env`, API keys, keystores — only the template `debug.keystore`).
- Every new source file starts with the AI-assistance + third-party-references header (see README › "AI use and sources"); keep it accurate when imports change.
- Never store tokens, passwords or keys in MMKV/AsyncStorage; never log them (server included). Show `friendlyAuthError()` text, not raw server errors.
- Use SQLite for server-side data.
- TMDB keys live only in `server/.env`; the app only ever gets image URLs, and only `https://image.tmdb.org/` ones are accepted. Keep the TMDB attribution wherever their images/data appear.
- Wikidata labels: prefer `en`, fall back to `mul` (many names now exist only as multilingual labels).
