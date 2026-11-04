<!-- CineShelf · AI-assisted text: drafted with Claude (Anthropic) via Claude Code, Nov 2026, from my requirements. See README › "AI use and sources". -->

# Contributing to CineShelf

How a change gets into CineShelf: branches, commits, pull requests, reviews and releases.

## Branches

CineShelf uses **GitHub flow**:

- `main` always passes every check. Nobody commits to it directly; it changes only through pull requests.
- Each change gets its own short-lived branch from `main`, named `type/short-description`:

  | Prefix | For | Example |
  | --- | --- | --- |
  | `feat/` | a new feature | `feat/tv-series` |
  | `fix/` | a bug fix | `fix/series-posters` |
  | `docs/` | documentation only | `docs/architecture-and-testing` |
  | `ci/`, `chore/` | build, tooling, dependencies | `ci/node-26` |
  | `refactor/`, `test/` | restructuring, or tests only | `test/migrations` |

- After its pull request is merged, the branch is deleted.

Why GitHub flow rather than Git Flow: there is one developer and one released version at a time, so long-lived `develop` and `release` branches would add merges without adding safety. Short branches keep each review small and conflicts rare.

## Commits

- One logical change per commit. Messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, for example `feat(search): add a Films | TV series switch`. The body explains *why*.
- Before every commit, run `npm run typecheck && npm test && npm run lint`; lint must report 0 errors. CI runs the same checks.
- Commits made with Claude Code end with a `Co-Authored-By: Claude …` line, so AI help stays visible in the history.
- Never commit secrets or private data: `.env`, `server/.env`, API keys, keystores (only the template `debug.keystore`), or anything in `server/data/` (the database and the import cache).

## Pull requests and reviews

1. Push the branch and open a pull request into `main`. The template asks what changed, why, and how it was tested.
2. **CI** (`.github/workflows/ci.yml`) runs typecheck, tests and lint on Node 24. A failing check means no merge.
3. **Review:** read the whole diff against the checklist in the template. In particular:
   - business rules live in the pure `*Logic.ts` files and have tests;
   - SQL goes through prepared statements only, and schema changes are a new migration in `server/db.ts`;
   - a change to the data stored on the phone bumps the `persist` version and adds a `migrate`;
   - tokens and passwords never reach logs, and sign-in errors are shown with `friendlyAuthError()`;
   - touchables have an accessibility role and label, and touch targets are at least 44 pt.
4. Merge with a **merge commit**, not a squash, so the branch's own commits stay in the history and the merge shows where the feature joined `main`.

## Releases and tags

- Versions follow [Semantic Versioning](https://semver.org): **major** for changes that break saved data or the server API, **minor** for new features (TV series was 1.1.0), **patch** for fixes.
- Each pull request adds its user-visible changes to `CHANGELOG.md` under *Unreleased*. A release moves them under the new version number.
- After merging a release, tag the merge commit on `main` with an annotated tag and push the tag:

  ```bash
  git switch main && git pull
  git tag -a v1.1.0 -m "CineShelf 1.1.0: TV series"
  git push origin v1.1.0
  ```

## Database and stored data

- **Server:** append a migration to `MIGRATIONS` in `server/db.ts`; never edit one that has already run. `PRAGMA user_version` records how far a database has been migrated, and `server/catalog.test.ts` checks that an old database upgrades without losing data.
- **Phone:** bump `version` in `src/store/useCollection.ts` and convert the old shape in `migrateCollectionState()`, with a test.
