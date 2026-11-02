import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createMMKV } from 'react-native-mmkv';
import { DEMO_ENTRIES, SEED_MOVIES } from '../data/seedMovies';
import type { CollectionState, MovieInput, WatchStatus } from '../data/types';
import * as logic from './collectionLogic';

// MMKV: fast synchronous key-value storage implemented in C++ and called through JSI.
const mmkv = createMMKV({ id: 'cineshelf-collection' });
const mmkvStorage: StateStorage = {
  getItem: key => mmkv.getString(key) ?? null,
  setItem: (key, value) => mmkv.set(key, value),
  removeItem: key => {
    mmkv.remove(key);
  },
};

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
  resetToDemo: () => void;
  clearAll: () => void;
}

export type CollectionStore = CollectionState & CollectionActions;

const pick = (s: CollectionStore): CollectionState => ({ customMovies: s.customMovies, entries: s.entries });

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
      resetToDemo: () => set(demoState()),
      clearAll: () => set(logic.EMPTY_STATE),
    }),
    {
      name: 'collection',
      version: 1,
      storage: createJSONStorage(() => mmkvStorage),
      partialize: pick, // persist data only, never the action functions
    },
  ),
);

/** Catalog + the user's own movies, in one array. */
export function useAllMovies() {
  const customMovies = useCollection(s => s.customMovies);
  return useMemo(() => logic.allMovies(SEED_MOVIES, { customMovies, entries: {} }), [customMovies]);
}
