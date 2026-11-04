// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react (MIT); react-native (MIT); react-native-mmkv (MIT); zustand (MIT).
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { createMMKV } from 'react-native-mmkv';
import { ACCENTS, DEFAULT_ACCENT, isAccentId, withAlpha, type AccentId } from './palette';

const neutrals = {
  light: {
    background: '#F7F5F2',
    surface: '#FFFFFF',
    text: '#1B1A19',
    muted: '#6B6661',
    border: '#E3DED8',
    watched: '#15803D',
    danger: '#B91C1C',
  },
  dark: {
    background: '#121110',
    surface: '#1E1C1A',
    text: '#F3F0EC',
    muted: '#A29C95',
    border: '#34302C',
    watched: '#4ADE80',
    danger: '#F87171',
  },
} as const;

// Colors for the run-to-the-cinema scene. The day sky picks up the accent tint.
const scenes = {
  light: { skyNight: '#312E81', skyNight2: '#1E1B4B', ground: '#E7E1DA', groundLine: '#D6CEC5', figure: '#1B1A19', star: '#FDE68A', doorLight: '#FCD34D', building: '#2B2724', buildingText: '#FFFFFF' },
  dark: { skyNight: '#1E1B4B', skyNight2: '#0B0A1F', ground: '#2A2622', groundLine: '#3A342F', figure: '#F3F0EC', star: '#FDE68A', doorLight: '#FCD34D', building: '#0E0D0C', buildingText: '#FFFFFF' },
} as const;

// ---------- Appearance preference ----------
// The accent follows your profile (saved on the server) and is cached here so the app opens in your colors.
// Not sensitive, so a plain (unencrypted) MMKV file is fine.

const prefs = createMMKV({ id: 'cineshelf-prefs' });
const prefsStorage: StateStorage = {
  getItem: key => prefs.getString(key) ?? null,
  setItem: (key, value) => prefs.set(key, value),
  removeItem: key => {
    prefs.remove(key);
  },
};

interface AppearanceStore {
  accent: AccentId;
  setAccent: (accent: AccentId) => void;
  /** Last chosen sort orders and filters (ids are checked where they're used). */
  listSort: string;
  /** My list: 'all' | 'film' | 'series'. */
  listKind: string;
  /** Search: films or TV series, each with its own sort. */
  catalogKind: string;
  catalogSort: string;
  seriesSort: string;
  setListSort: (id: string) => void;
  setListKind: (kind: string) => void;
  setCatalogKind: (kind: string) => void;
  setCatalogSort: (id: string) => void;
  setSeriesSort: (id: string) => void;
}

export const useAppearance = create<AppearanceStore>()(
  persist(
    set => ({
      accent: DEFAULT_ACCENT,
      setAccent: accent => set({ accent: isAccentId(accent) ? accent : DEFAULT_ACCENT }),
      listSort: 'list',
      listKind: 'all',
      catalogKind: 'film',
      catalogSort: 'popular',
      seriesSort: 'popular',
      setListSort: listSort => set({ listSort }),
      setListKind: listKind => set({ listKind }),
      setCatalogKind: catalogKind => set({ catalogKind }),
      setCatalogSort: catalogSort => set({ catalogSort }),
      setSeriesSort: seriesSort => set({ seriesSort }),
    }),
    {
      name: 'appearance',
      // Fields added later simply start at their defaults, so no version bump is needed for them.
      version: 1,
      storage: createJSONStorage(() => prefsStorage),
      partialize: s => ({
        accent: s.accent,
        listSort: s.listSort,
        listKind: s.listKind,
        catalogKind: s.catalogKind,
        catalogSort: s.catalogSort,
        seriesSort: s.seriesSort,
      }),
    },
  ),
);

// ---------- Theme ----------

function buildTheme(mode: 'light' | 'dark', accentId: AccentId) {
  const a = ACCENTS[mode][accentId];
  const n = neutrals[mode];
  const scene = scenes[mode];
  return {
    mode,
    accentId,
    ...n,
    accent: a.accent,
    accent2: a.accent2,
    accentText: a.accentText,
    accentSoft: a.accentSoft,
    /** CSS gradient strings for `backgroundImage` (React Native New Architecture). */
    gradient: {
      hero: `linear-gradient(135deg, ${a.accent} 0%, ${a.accent2} 100%)`,
      heroSoft: `linear-gradient(180deg, ${a.accentSoft} 0%, ${n.background} 100%)`,
      skyDay: `linear-gradient(180deg, ${n.surface} 0%, ${a.accentSoft} 100%)`,
      skyNight: `linear-gradient(180deg, ${scene.skyNight2} 0%, ${scene.skyNight} 100%)`,
      facade: `linear-gradient(180deg, ${a.accent} 0%, ${a.accent2} 100%)`,
      doorGlow: `radial-gradient(circle at 50% 100%, ${scene.doorLight} 0%, ${withAlpha(scene.doorLight, 0)} 70%)`,
    },
    shadow: mode === 'light' ? `0px 6px 16px ${withAlpha(a.accent, 0.18)}` : `0px 6px 16px ${withAlpha('#000000', 0.5)}`,
    scene,
  };
}

export type Theme = ReturnType<typeof buildTheme>;

export function useTheme(): Theme {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const accent = useAppearance(s => s.accent);
  return useMemo(() => buildTheme(mode, accent), [mode, accent]);
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export function formatRuntime(minutes: number): string {
  if (minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
