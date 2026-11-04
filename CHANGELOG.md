<!-- CineShelf · AI-assisted text: drafted with Claude (Anthropic) via Claude Code, Nov 2026. See README › "AI use and sources". -->

# Changelog

All notable changes to CineShelf. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added

- `docs/ARCHITECTURE.md` (parts, design decisions, data, security, events, interoperability) and `docs/TESTING.md` (what the 131 tests cover, the hand checks, and the gaps).

## [1.1.0] - 2026-11-04

TV series.

### Added

- **TV series** in Search: a *Films | TV series* switch over 10,000 series from Wikidata, with posters from TMDB. Each series shows its run ("2008–2013", or "2019–" while it is still on), seasons, episodes, episode length, network and creators. Search also matches creators, and there is a *Most seasons* sort.
- Series go in the same To-Watch and Watched lists. **My list** has an *All / Films / TV series* filter, and Stats counts a watched series as episodes × episode length.
- `npm run import:series` builds the series part of the catalog. It leaves out award shows, news, sports, talk and game shows, song contests and TV films.

### Changed

- The **My movies** tab is now **My list**.
- *Longest first* sorts by total watch time, so a long series comes before a long film.
- Chips and switches have 44 pt touch targets.

### Database

- Server migrations 4 and 5: films and series share the catalog table, told apart by `kind`; the TMDB cache is keyed by media type, because TMDB numbers films and TV shows separately; TMDB's last air year is stored to tell a revived show from a finished one.
- Lists saved on the phone move to version 3; titles saved earlier become films.

## [1.0.0] - 2026-11-04

The first complete version: accounts on your own server, a 30,000-film catalog, profiles and the run to the cinema.

### Added

- **Accounts** on your own server (Node.js 24 and SQLite): sign-up and sign-in, scrypt-hashed passwords, hashed session tokens that expire and can be revoked, rate-limited sign-ins.
- **Account & security** screen: change password, sign out on all devices, delete the account (which also erases the lists on the phone).
- **Secure storage on the phone:** the session token in the iOS Keychain or Android Keystore, and each account's lists in their own AES-256-encrypted database.
- **Film catalog** of 30,000 films from Wikidata with posters from TMDB: search by title or director, genre filter, sorting, results that load as you scroll, and the films on the phone when the server can't be reached.
- **Profile** with photo, name, location, bio, favourite genres and colour themes (every theme passes WCAG AA contrast).
- **The run to the cinema:** a 40-second animation of a jointed SVG avatar, with a restart button.
- **App icon** for Android (adaptive and themed) and iOS.
- The native Android and iOS projects in the repository, ESLint and Prettier.
- CI on GitHub Actions (typecheck, tests, lint), a pull request template, `CONTRIBUTING.md` and this changelog.

### Changed

- Tabs in the order Profile, Search, My movies, Stats; the app still opens on My movies.
- Lists can be sorted by title, year, rating or runtime, and the choice is remembered.

### Note on the history

Everything after the starter (0.1.0) was first built without commits. On 4 November 2026 it was split into reviewable pull requests: this release, then the TV series (1.1.0). From 1.0.0 on, every change goes through a branch, a pull request with CI, and a tag for each release.

## [0.1.0] - 2026-11-02

### Added

- The starter app: 30 built-in films, To-Watch and Watched lists, ratings and notes, an add-a-movie form, genres and stats, and unit tests.

[Unreleased]: https://github.com/OWNER/cineshelf/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/OWNER/cineshelf/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/OWNER/cineshelf/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/OWNER/cineshelf/releases/tag/v0.1.0
