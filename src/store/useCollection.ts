// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native-mmkv (MIT); zustand (MIT).
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createMMKV, deleteMMKV, existsMMKV, type MMKV } from 'react-native-mmkv';
import { collectionStorageId } from '../auth/authLogic';
import { DEMO_ENTRIES, SEED_MOVIES } from '../data/seedMovies';
import type { CollectionState, Movie, MovieInput, WatchStatus } from '../data/types';
import * as logic from './collectionLogic';

// MMKV: fast synchronous key-value storage implemented in C++ and called through JSI.
// Each signed-in account gets its own AES-256 encrypted instance; its key lives in the Keychain/Keystore.
// While nobody is signed in, writes go nowhere so data can't leak between accounts.
const PERSIST_KEY = 'collection';
const LEGACY_ID = 'cineshelf-collection'; // pre-login builds stored one unencrypted instance

const noStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

function storageFor(mmkv: MMKV): StateStorage {
  return {
    getItem: key => mmkv.getString(key) ?? null,
    setItem: (key, value) => mmkv.set(key, value),
    removeItem: key => {
      mmkv.remove(key);
    },
  };
}

function demoState(): CollectionState {
  let state = logic.EMPTY_STATE;
  const start = Date.now() - DEMO_ENTRIES.length * 60_000;
  DEMO_ENTRIES.forEach((d, i) => {
    state = logic.setStatus(state, d.movieId, d.status, new Date(start + i * 60_000));
    if (d.rating !== undefined) state = logic.setRating(state, d.movieId, d.rating);
  });
  return state;
}

interface CollectionActions {
  setStatus: (movieId: string, status: WatchStatus) => void;
  toggleStatus: (movieId: string) => void;
  remove: (movieId: string) => void;
  rate: (movieId: string, rating: number | undefined) => void;
  setNotes: (movieId: string, notes: string) => void;
  /** Returns validation errors, or [] on success. */
  addMovie: (input: MovieInput, status?: WatchStatus) => string[];
  deleteCustomMovie: (movieId: string) => void;
  /** Put a film from the server catalog in a list (saves its details on the phone). Returns the id used. */
  addFilm: (film: Movie, status: WatchStatus) => string;
  /** Update the saved copy of a catalog film that's in a list (e.g. a poster arrived). */
  refreshFilm: (film: Movie) => void;
  resetToDemo: () => void;
  clearAll: () => void;
}

export type CollectionStore = CollectionState & CollectionActions;

const pick = (s: CollectionStore): CollectionState => ({
  customMovies: s.customMovies,
  entries: s.entries,
  catalogMovies: s.catalogMovies,
});


export const useCollection = create<CollectionStore>()(
  persist(
    (set, get) => ({
      // First launch shows a few demo entries; afterwards the persisted state replaces them.
      ...demoState(),

      setStatus: (movieId, status) => set(logic.setStatus(pick(get()), movieId, status)),
      toggleStatus: movieId => set(logic.toggleStatus(pick(get()), movieId)),
      remove: movieId => set(logic.removeEntry(pick(get()), movieId)),
      rate: (movieId, rating) => set(logic.setRating(pick(get()), movieId, rating)),
      setNotes: (movieId, notes) => set(logic.setNotes(pick(get()), movieId, notes)),
      addMovie: (input, status) => {
        const result = logic.addCustomMovie(pick(get()), SEED_MOVIES, input, { status });
        if (!result.ok) return result.errors;
        set(result.state);
        return [];
      },
      deleteCustomMovie: movieId => set(logic.deleteCustomMovie(pick(get()), movieId)),
      addFilm: (film, status) => {
        const state = pick(get());
        const result = logic.addFilmToList(state, logic.allMovies(SEED_MOVIES, state), film, status);
        set(result.state);
        return result.movieId;
      },
      refreshFilm: film => set(logic.refreshCatalogMovie(pick(get()), film)),
      resetToDemo: () => set(demoState()),
      clearAll: () => set(logic.EMPTY_STATE),
    }),
    {
      name: PERSIST_KEY,
      version: 3,
      migrate: logic.migrateCollectionState,
      storage: createJSONStorage(() => noStorage),
      partialize: pick, // persist data only, never the action functions
      skipHydration: true, // hydrated by openUserCollection() once an account is signed in
    },
  ),
);

/** Points the store at this account's encrypted storage and loads its lists. */
export async function openUserCollection(userId: string, encryptionKey: string): Promise<void> {
  const mmkv = createMMKV({ id: collectionStorageId(userId), encryptionKey, encryptionType: 'AES-256' });

  // One-time move of data saved by the pre-login build into the first account that signs in,
  // then delete the unencrypted copy.
  if (existsMMKV(LEGACY_ID)) {
    const legacy = createMMKV({ id: LEGACY_ID });
    const saved = legacy.getString(PERSIST_KEY);
    if (saved && !mmkv.contains(PERSIST_KEY)) mmkv.set(PERSIST_KEY, saved);
    deleteMMKV(LEGACY_ID);
  }

  useCollection.persist.setOptions({ storage: createJSONStorage(() => storageFor(mmkv)) });
  await useCollection.persist.rehydrate();
}

/** Erases this account's lists from the phone (used when the account is deleted). */
export function deleteUserCollection(userId: string): void {
  deleteMMKV(collectionStorageId(userId));
}

/** Detaches storage first, then clears memory, so the reset never overwrites the saved lists. */
export function closeUserCollection(): void {
  useCollection.persist.setOptions({ storage: createJSONStorage(() => noStorage) });
  useCollection.getState().resetToDemo();
}

/** Built-in movies + your own + saved copies of catalog films in your lists, in one array. */
export function useAllMovies() {
  const customMovies = useCollection(s => s.customMovies);
  const catalogMovies = useCollection(s => s.catalogMovies);
  return useMemo(() => logic.allMovies(SEED_MOVIES, { customMovies, entries: {}, catalogMovies }), [customMovies, catalogMovies]);
}

/** The persisted collection as one stable object (for the pure logic functions). */
export function useCollectionState(): CollectionState {
  const entries = useCollection(s => s.entries);
  const customMovies = useCollection(s => s.customMovies);
  const catalogMovies = useCollection(s => s.catalogMovies);
  return useMemo(() => ({ entries, customMovies, catalogMovies }), [entries, customMovies, catalogMovies]);
}
