## What and why

<!-- What does this change do for someone using CineShelf, and why is it needed? -->

## How it was tested

<!-- New or changed tests, and what you tried in the app (emulator or phone, signed in and out, offline). -->

## Checklist

- [ ] `npm run typecheck`, `npm test` and `npm run lint` pass (CI runs them too)
- [ ] New rules are in the pure `*Logic.ts` files, with tests
- [ ] Server schema changes are a new migration in `server/db.ts`; changed app data bumps the `persist` version with a `migrate`
- [ ] No secrets or personal data in the diff (`.env`, `server/.env`, keys, photos, `server/data/`)
- [ ] New source files start with the AI-assistance and third-party header, and existing headers are still accurate
- [ ] Touchables have an accessibility role and label; touch targets are at least 44 pt
- [ ] `README.md`, `CLAUDE.md` and `CHANGELOG.md` are updated where behaviour or commands changed
