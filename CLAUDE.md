# CineShelf — notes for Claude Code

Personal movie collection app. React Native 0.88.1, React 19.3, Hermes, New Architecture, TypeScript strict.

## Commands
- `npm test` — Vitest unit tests (pure logic only, no RN runtime)
- `npm run typecheck` — `tsc --noEmit`
- `npm start` / `npm run android` / `npm run ios`

Run `npm run typecheck && npm test` before every commit.

## Architecture
- `src/data/` — types and the built-in seed catalog. Genres must come from `GENRES`.
- `src/store/collectionLogic.ts` — ALL business rules as pure functions returning new state. Add tests here for any new rule.
- `src/store/useCollection.ts` — Zustand store, persisted to MMKV. Actions only call logic functions; keep it thin.
- `src/screens/` — one file per screen; navigation types in `src/navigation/types.ts`.
- `src/ui/` — shared components and theme. Use `useTheme()` colors, never hard-coded colors in screens.

## Conventions
- Every touchable gets `accessibilityRole` and a label; touch targets ≥ 44 pt.
- Bump the `persist` `version` in useCollection.ts and add a `migrate` when the stored shape changes.
- Conventional Commits (`feat(search): …`), small PRs, never push to `main` directly.
- Never commit secrets (`.env`, API keys, keystores).
