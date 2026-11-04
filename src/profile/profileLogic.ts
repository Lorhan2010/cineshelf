// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Profile rules shared by the app and the account server. A leaf module (no imports):
// the allowed genres and accent ids are passed in, so Node can load this file directly.

export const PROFILE_LIMITS = {
  displayName: 40,
  bio: 160,
  location: 60,
  favoriteGenres: 5,
} as const;

/** Largest stored avatar. The app resizes to 512×512 JPEG first, which is usually 30–90 KB. */
export const MAX_AVATAR_BYTES = 1_000_000;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AvatarType = (typeof AVATAR_TYPES)[number];

export interface ProfileInput {
  displayName: string;
  bio: string;
  location: string;
  favoriteGenres: string[];
  accent: string;
}

/** What GET /profile returns. */
export interface Profile extends ProfileInput {
  email: string;
  memberSince: string; // ISO date
  /** Changes whenever the photo changes (used to refresh the image); null = no photo. */
  avatarVersion: string | null;
}

export interface ProfileRules {
  genres: readonly string[];
  accents: readonly string[];
}

// Control characters (incl. newlines in single-line fields) and invisible direction overrides.
// Matching control characters is the whole point of this pattern, hence the exception:
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

function cleanLine(s: string): string {
  return s.replace(CONTROL, '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

function cleanMultiline(s: string): string {
  return s
    .replace(CONTROL, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Counts user-perceived characters, so an emoji counts as one. */
export function charCount(s: string): number {
  return Array.from(s).length;
}

export type ProfileValidation = { ok: true; value: ProfileInput } | { ok: false; errors: string[] };

/** Cleans and checks profile edits. Returns the normalized value to save, or readable problems. */
export function validateProfile(input: Partial<Record<keyof ProfileInput, unknown>>, rules: ProfileRules): ProfileValidation {
  const errors: string[] = [];
  const str = (v: unknown) => (typeof v === 'string' ? v : '');

  const displayName = cleanLine(str(input.displayName));
  const bio = cleanMultiline(str(input.bio));
  const location = cleanLine(str(input.location));

  if (charCount(displayName) > PROFILE_LIMITS.displayName) errors.push(`Name can be at most ${PROFILE_LIMITS.displayName} characters.`);
  if (charCount(bio) > PROFILE_LIMITS.bio) errors.push(`Bio can be at most ${PROFILE_LIMITS.bio} characters.`);
  if (charCount(location) > PROFILE_LIMITS.location) errors.push(`Location can be at most ${PROFILE_LIMITS.location} characters.`);

  const rawGenres = Array.isArray(input.favoriteGenres) ? input.favoriteGenres : [];
  const favoriteGenres = [...new Set(rawGenres.filter((g): g is string => typeof g === 'string'))];
  if (favoriteGenres.some(g => !rules.genres.includes(g))) errors.push('Pick favorite genres from the list.');
  if (favoriteGenres.length > PROFILE_LIMITS.favoriteGenres) {
    errors.push(`Pick up to ${PROFILE_LIMITS.favoriteGenres} favorite genres.`);
  }

  const accent = str(input.accent);
  if (!rules.accents.includes(accent)) errors.push('Pick a color theme from the list.');

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { displayName, bio, location, favoriteGenres, accent } };
}

/** "Leo Fernandes" → "LF", "leo@example.com" → "L". For the avatar placeholder. */
export function initials(displayName: string, email: string): string {
  const name = displayName.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    const first = Array.from(parts[0] ?? '')[0] ?? '';
    const last = parts.length > 1 ? (Array.from(parts[parts.length - 1]!)[0] ?? '') : '';
    return (first + last).toUpperCase();
  }
  return (Array.from(email.trim())[0] ?? '?').toUpperCase();
}

/** Name to greet the user with: their display name, else the part of the email before "@". */
export function greetingName(displayName: string, email: string): string {
  return displayName.trim() || email.split('@')[0] || 'there';
}

/** Identifies an image by its first bytes (never trust the declared type). */
export function sniffImageType(bytes: Uint8Array): AvatarType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) === 'RIFF' &&
    String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/** "2026-11-03T…" → "November 2026". */
export function formatMemberSince(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Message safe to show for a failed profile request (never raw server text). */
export function friendlyProfileError(error: { status?: number; code?: string } | null | undefined): string {
  switch (error?.code) {
    case 'invalid_image':
      return 'That photo couldn’t be used. Pick a JPEG, PNG or WebP image.';
    case 'image_too_large':
      return 'That photo is too large. Pick a smaller one.';
    case 'over_request_rate_limit':
      return 'Too many changes in a short time. Try again in a few minutes.';
    case 'invalid_input':
      return 'Some details aren’t valid. Check the highlighted fields.';
    case 'network':
      return 'Could not reach the server. Check your connection and try again.';
  }
  if (error?.status === 401) return 'Your session ended. Please sign in again.';
  return 'Something went wrong. Please try again.';
}
