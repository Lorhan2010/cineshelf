// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { ACCENTS, ACCENT_IDS, POSTER_GRADIENTS, contrastRatio, hashString, isAccentId, posterGradient, withAlpha } from './palette';

// Must match the neutral surfaces in theme.ts.
const SURFACES = {
  light: { surface: '#FFFFFF', background: '#F7F5F2' },
  dark: { surface: '#1E1C1A', background: '#121110' },
} as const;

describe('accent themes are readable (WCAG AA, 4.5:1)', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const id of ACCENT_IDS) {
      const a = ACCENTS[mode][id];
      it(`${mode}/${id}`, () => {
        expect(contrastRatio(a.accentText, a.accent)).toBeGreaterThanOrEqual(4.5); // filled buttons
        expect(contrastRatio(a.accent, SURFACES[mode].surface)).toBeGreaterThanOrEqual(4.5); // outlined buttons, links
        expect(contrastRatio(a.accent, SURFACES[mode].background)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(a.accentText, a.accent2)).toBeGreaterThanOrEqual(4.5); // text over gradients
      });
    }
  }
});

describe('posters', () => {
  it('keep white initials readable on both gradient stops', () => {
    for (const [from, to] of POSTER_GRADIENTS) {
      expect(contrastRatio('#FFFFFF', from)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#FFFFFF', to)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('give a movie the same colors every time and spread movies across colors', () => {
    expect(posterGradient('seed-006')).toEqual(posterGradient('seed-006'));
    expect(hashString('abc')).toBe(hashString('abc'));
    const used = new Set(Array.from({ length: 30 }, (_, i) => posterGradient(`seed-${String(i + 1).padStart(3, '0')}`)[0]));
    expect(used.size).toBeGreaterThanOrEqual(6);
  });
});

describe('helpers', () => {
  it('contrast ratio matches known values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it('adds alpha and recognises accent ids', () => {
    expect(withAlpha('#C2410C', 0.5)).toBe('#C2410C80');
    expect(withAlpha('#C2410C', 2)).toBe('#C2410CFF');
    expect(isAccentId('ocean')).toBe(true);
    expect(isAccentId('neon')).toBe(false);
  });
});
