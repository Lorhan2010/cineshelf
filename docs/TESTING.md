<!-- CineShelf · AI-assisted text: drafted with Claude (Anthropic) via Claude Code, Nov 2026, from my requirements. See README › "AI use and sources". -->

# Testing CineShelf

## Running the checks

```bash
npm test            # 131 tests with Vitest, about 10 seconds
npm run typecheck   # TypeScript for the app and the server
npm run lint        # ESLint with the React Native rules; 0 errors allowed
```

Run all three before every commit. GitHub Actions runs the same three on every pull request and every push to `main` (`.github/workflows/ci.yml`), and a failing check blocks the merge.

## What the tests cover

There are two kinds of automated test:

1. **Pure logic.** The rules in the `*Logic.ts` files and the colour palette are tested without React Native, a phone or a network: given this state and this action, expect that state. These tests are fast and exact.
2. **The server over real HTTP.** Each server test starts the real server on a random port, with a fresh in-memory SQLite database, and talks to it with `fetch`, the way the app does. TMDB is replaced by a fake that returns known answers and records the calls, so no test uses the network or a real key.

| File | Tests | What it checks |
| --- | ---: | --- |
| `src/store/collectionLogic.test.ts` | 25 | Adding, moving and removing titles; ratings and notes; your own films and their validation; search, genres and stats; catalog titles saved for offline use; sorting; upgrading saved lists (v1 to v2, v2 to v3); series watch time, the films/series filter, and a series never being mistaken for a built-in film |
| `server/catalog.test.ts` | 20 | Search, genre filter, sorting and paging of `/films`; film details and TMDB look-ups; TV series: kept apart from films, seasons sort, TMDB's separate TV ids, revived versus finished shows, no title imported as both kinds, old cache entries fetched again; upgrading an old database |
| `server/app.test.ts` | 18 | Sign-up, sign-in and sign-out; the same answer for a wrong password and an unknown email; no plain-text passwords or tokens; 30-day session expiry; rate-limited password guessing; junk input; profiles and photos (checking the real file type), each account seeing only its own; change password, sign out everywhere, delete account |
| `src/catalog/catalogLogic.test.ts` | 15 | Sort keys ("The Matrix" sorts under M), accent-insensitive search, query parsing and clamping, TMDB image addresses, series years and sizes, and how Wikidata and TMDB are weighed on whether a show has ended |
| `src/auth/authLogic.test.ts` | 14 | Email and password rules, friendly error messages that never show raw server text, which server addresses are allowed (HTTPS anywhere, plain HTTP only to local addresses in development), password changes |
| `src/ui/palette.test.ts` | 14 | Every colour theme passes WCAG AA contrast (4.5:1) in light and dark mode; poster gradients; colour helpers |
| `src/profile/profileLogic.test.ts` | 10 | Cleaning and limiting profile details (emoji count as one character), initials and dates, recognising JPEG, PNG and WebP from their bytes (and rejecting SVG and HTML), error messages |
| `src/ui/cinemaRunLogic.test.ts` | 10 | The 40-second run: easing, stopping at the door, the door opening, the countdown for screen readers; and the avatar's anatomy: knees never bend the wrong way, the far limbs stay half a stride behind |
| `server/import/genreMap.test.ts` | 5 | Turning Wikidata's genre labels for films and TV series into CineShelf's genres |

## Tested by hand

Some things need the real app, so they're checked on the Android emulator before a release:

- Signing up, signing in, signing out, and reopening the app while signed in.
- Searching films and TV series, the genre chips, every sort, scrolling to load more, and Search with the server stopped.
- Opening a film and a series, adding them to To-Watch and Watched, rating, notes, removing.
- My list with the All / Films / TV series filter, and the Stats screen.
- The profile: photo from the gallery or camera, details, colour themes, and the Account & security screen.
- The run to the cinema, its restart button, and *Reduce motion*.

## What isn't tested automatically yet

- **Screens and components.** There are no rendering tests (for example with React Native Testing Library). Logic is kept out of the screens to limit the risk.
- **The native modules** (Keychain/Keystore, MMKV encryption, the photo picker) only run on a device, so they are covered by the hand checks.
- **End-to-end runs** on a device with a tool such as Maestro or Detox, and the iOS build, which needs a Mac.
- **The live Wikidata and TMDB services.** The import scripts are run by hand and print what they imported and what they left out.
