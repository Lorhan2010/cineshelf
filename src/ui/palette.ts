// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Color data and color math. A leaf module (no imports) so the server can share ACCENT_IDS.

export const ACCENT_IDS = ['sunset', 'ocean', 'lagoon', 'grape', 'rose'] as const;
export type AccentId = (typeof ACCENT_IDS)[number];
export const DEFAULT_ACCENT: AccentId = 'sunset';

export interface AccentSwatch {
  label: string;
  /** Solid accent: buttons, selected tabs, links. */
  accent: string;
  /** Second gradient stop, a neighbouring hue so gradients glow instead of fading. */
  accent2: string;
  /** Text/icons placed on `accent`. */
  accentText: string;
  /** Very light tint for selected rows and soft backgrounds. */
  accentSoft: string;
}

// Light: 700-level hues (≥4.5:1 on white). Dark: 300/400-level hues (≥4.5:1 on the dark surface).
export const ACCENTS: Record<'light' | 'dark', Record<AccentId, AccentSwatch>> = {
  light: {
    sunset: { label: 'Sunset', accent: '#C2410C', accent2: '#BE185D', accentText: '#FFFFFF', accentSoft: '#FFEDD5' },
    ocean: { label: 'Ocean', accent: '#0369A1', accent2: '#4338CA', accentText: '#FFFFFF', accentSoft: '#E0F2FE' },
    lagoon: { label: 'Lagoon', accent: '#0F766E', accent2: '#0369A1', accentText: '#FFFFFF', accentSoft: '#CCFBF1' },
    grape: { label: 'Grape', accent: '#7E22CE', accent2: '#BE185D', accentText: '#FFFFFF', accentSoft: '#F3E8FF' },
    rose: { label: 'Rose', accent: '#BE185D', accent2: '#C2410C', accentText: '#FFFFFF', accentSoft: '#FCE7F3' },
  },
  dark: {
    sunset: { label: 'Sunset', accent: '#FB923C', accent2: '#F472B6', accentText: '#1B1A19', accentSoft: '#3B2414' },
    ocean: { label: 'Ocean', accent: '#38BDF8', accent2: '#818CF8', accentText: '#0C1A24', accentSoft: '#102A3A' },
    lagoon: { label: 'Lagoon', accent: '#2DD4BF', accent2: '#38BDF8', accentText: '#0B1F1D', accentSoft: '#0F2E2B' },
    grape: { label: 'Grape', accent: '#C084FC', accent2: '#F472B6', accentText: '#1E1029', accentSoft: '#2A1A3A' },
    rose: { label: 'Rose', accent: '#F472B6', accent2: '#FB923C', accentText: '#2A0E1C', accentSoft: '#3A1628' },
  },
};

/** Movie "poster" gradients: deep hues so white initials stay readable (≥4.5:1 on both stops). */
export const POSTER_GRADIENTS: ReadonlyArray<readonly [string, string]> = [
  ['#B45309', '#7C2D12'],
  ['#0E7490', '#164E63'],
  ['#4338CA', '#312E81'],
  ['#BE185D', '#831843'],
  ['#047857', '#064E3B'],
  ['#7E22CE', '#581C87'],
  ['#B91C1C', '#7F1D1D'],
  ['#1D4ED8', '#1E3A8A'],
  ['#A21CAF', '#701A75'],
  ['#0F766E', '#134E4A'],
];

/* eslint-disable no-bitwise -- hashing and RGB channel unpacking are bit operations by nature */

/** Stable 32-bit FNV-1a hash, so a movie always gets the same colors on every device. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function posterGradient(key: string): readonly [string, string] {
  return POSTER_GRADIENTS[hashString(key) % POSTER_GRADIENTS.length]!;
}

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === 'string' && (ACCENT_IDS as readonly string[]).includes(value);
}

// ---------- WCAG contrast ----------

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Expected #RRGGBB, got ${hex}`);
  const n = parseInt(m[1]!, 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/* eslint-enable no-bitwise */

/** `#RRGGBB` + alpha (0–1) → `#RRGGBBAA`, for translucent tints. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return hex + a.toString(16).padStart(2, '0').toUpperCase();
}

/**
 * The runner in the cinema animation, drawn after the user's photo: short dark buzz cut, full dark
 * beard greying at the chin, thin rectangular tinted glasses, black shirt with a white rounded
 * print, silver chain. Fixed colors on purpose (it's a likeness, not a theme).
 */
export const RUNNER_LOOK = {
  skin: '#E2AF93',
  skinShade: '#C9917A',
  skinDeep: '#A8705C',
  lip: '#B5766A',
  eye: '#2A211E',
  hair: '#4A3A2E',
  beard: '#3A2D24',
  beardGrey: '#A39C93',
  frame: '#26262B',
  lens: '#8E5F63CC',
  shirt: '#151518',
  shirtLight: '#2A2A30',
  button: '#34343B',
  print: '#F3F3F3',
  chain: '#C7CCD3',
  trousers: '#2C3442',
  trousersFar: '#222833',
  shoe: '#EFEFEF',
  sole: '#9C9C9C',
} as const;
