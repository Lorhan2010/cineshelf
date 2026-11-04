// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { GENRES } from '../data/types';
import { ACCENT_IDS } from '../ui/palette';
import { charCount, formatMemberSince, greetingName, initials, sniffImageType, validateProfile } from './profileLogic';

const rules = { genres: GENRES, accents: ACCENT_IDS };
const base = { displayName: 'Leo', bio: '', location: '', favoriteGenres: [] as string[], accent: 'sunset' };

describe('validateProfile', () => {
  it('cleans whitespace, control characters and duplicate genres', () => {
    const r = validateProfile(
      { ...base, displayName: '  Leo \n  Fernandes‮ ', bio: 'Loves\r\n\r\n\r\n\r\nsci-fi  ', location: ' Lisbon\t', favoriteGenres: ['Drama', 'Drama', 'Horror'] },
      rules,
    );
    expect(r).toEqual({
      ok: true,
      value: { displayName: 'Leo Fernandes', bio: 'Loves\n\nsci-fi', location: 'Lisbon', favoriteGenres: ['Drama', 'Horror'], accent: 'sunset' },
    });
  });

  it('allows an empty name (the app falls back to the email)', () => {
    expect(validateProfile({ ...base, displayName: '   ' }, rules).ok).toBe(true);
  });

  it('enforces length limits counting emoji as one character', () => {
    expect(charCount('🎬🍿')).toBe(2);
    expect(validateProfile({ ...base, displayName: '🎬'.repeat(40) }, rules).ok).toBe(true);
    expect(validateProfile({ ...base, displayName: 'x'.repeat(41) }, rules)).toEqual({ ok: false, errors: ['Name can be at most 40 characters.'] });
    expect(validateProfile({ ...base, bio: 'x'.repeat(161) }, rules).ok).toBe(false);
    expect(validateProfile({ ...base, location: 'x'.repeat(61) }, rules).ok).toBe(false);
  });

  it('only accepts known genres (max 5) and color themes', () => {
    expect(validateProfile({ ...base, favoriteGenres: ['Anime'] }, rules)).toEqual({ ok: false, errors: ['Pick favorite genres from the list.'] });
    expect(validateProfile({ ...base, favoriteGenres: GENRES.slice(0, 6) }, rules).ok).toBe(false);
    expect(validateProfile({ ...base, accent: 'neon' }, rules)).toEqual({ ok: false, errors: ['Pick a color theme from the list.'] });
  });

  it('treats wrong types as empty rather than crashing', () => {
    const r = validateProfile({ displayName: 42, bio: null, location: {}, favoriteGenres: 'Drama', accent: 'ocean' }, rules);
    expect(r).toEqual({ ok: true, value: { displayName: '', bio: '', location: '', favoriteGenres: [], accent: 'ocean' } });
  });
});

describe('display helpers', () => {
  it('builds initials and a greeting', () => {
    expect(initials('Leo Fernandes', 'leo@example.com')).toBe('LF');
    expect(initials('  ana  ', 'x@y.z')).toBe('A');
    expect(initials('', 'leo@example.com')).toBe('L');
    expect(initials('Émile Zola', '')).toBe('ÉZ');
    expect(greetingName('', 'leo.f@example.com')).toBe('leo.f');
    expect(greetingName('Leo', 'leo@example.com')).toBe('Leo');
  });

  it('formats the member-since date', () => {
    expect(formatMemberSince('2026-11-03T09:33:50.000Z')).toBe('November 2026');
    expect(formatMemberSince('nope')).toBe('');
  });
});

describe('sniffImageType', () => {
  it('recognises JPEG, PNG and WebP by their bytes', () => {
    expect(sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe('image/jpeg');
    expect(sniffImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    const webp = new TextEncoder().encode('RIFF\u0000\u0000\u0000\u0000WEBPVP8 ');
    expect(sniffImageType(webp)).toBe('image/webp');
  });

  it('rejects anything else, including SVG and HTML', () => {
    expect(sniffImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode('<html>'))).toBeNull();
    expect(sniffImageType(new Uint8Array())).toBeNull();
  });
});

describe('friendlyProfileError', () => {
  it('maps known failures and hides everything else', async () => {
    const { friendlyProfileError } = await import('./profileLogic');
    expect(friendlyProfileError({ code: 'invalid_image', status: 415 })).toMatch(/JPEG, PNG or WebP/);
    expect(friendlyProfileError({ code: 'network', status: 0 })).toMatch(/reach the server/);
    expect(friendlyProfileError({ status: 401 })).toMatch(/sign in again/);
    expect(friendlyProfileError({ status: 500, code: 'internal' })).toBe('Something went wrong. Please try again.');
  });
});
