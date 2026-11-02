import { useColorScheme } from 'react-native';

const light = {
  background: '#F7F5F2',
  surface: '#FFFFFF',
  text: '#1B1A19',
  muted: '#6B6661',
  border: '#E3DED8',
  accent: '#C2410C', // warm cinema orange
  accentText: '#FFFFFF',
  watched: '#15803D',
  danger: '#B91C1C',
};

const dark: typeof light = {
  background: '#121110',
  surface: '#1E1C1A',
  text: '#F3F0EC',
  muted: '#A29C95',
  border: '#34302C',
  accent: '#FB923C',
  accentText: '#1B1A19',
  watched: '#4ADE80',
  danger: '#F87171',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export function formatRuntime(minutes: number): string {
  if (minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
