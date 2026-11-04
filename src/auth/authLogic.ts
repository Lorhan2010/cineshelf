// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Pure auth rules: no React Native or network imports, so they are unit-tested in Node.

export type AuthMode = 'signIn' | 'signUp';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72; // keeps hashing cost bounded; plenty for passphrases

export interface CredentialsInput {
  email: string;
  password: string;
  /** Only checked when signing up. */
  confirmPassword?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Deliberately simple: one "@", something on both sides, a dot in the domain, no spaces.
// The server is the real authority; this only catches typos before a round trip.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

/** Returns human-readable problems with the form, or [] when it can be submitted. */
export function validateCredentials(mode: AuthMode, input: CredentialsInput): string[] {
  const errors: string[] = [];
  if (!isValidEmail(input.email)) errors.push('Enter a valid email address.');

  if (mode === 'signIn') {
    if (input.password.length === 0) errors.push('Enter your password.');
    return errors;
  }

  const pw = input.password;
  if (pw.length < PASSWORD_MIN_LENGTH) {
    errors.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
  } else if (pw.length > PASSWORD_MAX_LENGTH) {
    errors.push(`Password must be at most ${PASSWORD_MAX_LENGTH} characters.`);
  }
  if (pw.length >= PASSWORD_MIN_LENGTH && !(/[A-Za-z]/.test(pw) && /\d/.test(pw))) {
    errors.push('Password must contain at least one letter and one number.');
  }
  if (pw.trim() !== pw) errors.push('Password cannot start or end with a space.');
  if (input.confirmPassword !== pw) errors.push('Passwords do not match.');
  return errors;
}

/**
 * Turns an account-server error into a message safe to show. Sign-in failures never reveal
 * whether the email exists (avoids account enumeration); unknown errors get a generic line
 * instead of raw server text.
 */
export function friendlyAuthError(error: { message?: string; status?: number; code?: string } | null | undefined): string {
  if (!error) return 'Something went wrong. Please try again.';
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();

  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }
  if (code === 'wrong_password') return 'That password is not correct.';
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
    return 'Confirm your email first: open the link we sent you, then sign in.';
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (code === 'weak_password' || msg.includes('weak password') || msg.includes('password should')) {
    return 'That password is too weak. Use a longer one with letters and numbers.';
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || error.status === 429) {
    return 'Too many attempts. Wait a minute and try again.';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Could not reach the server. Check your internet connection.';
  }
  return 'Something went wrong. Please try again.';
}

export type ApiConfig = { ok: true; url: string } | { ok: false; reason: string };

// Addresses that can only be this computer or a home/office network, never the public internet.
const LOCAL_HOST_RE = /^(localhost|127(\.\d{1,3}){3}|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/;

/**
 * Validates API_URL from .env. HTTPS is required so passwords and tokens never travel in clear text.
 * Development builds may use plain http:// to a server on this computer or the local network only.
 */
export function parseApiUrl(raw: string | undefined, opts: { allowInsecureLocal: boolean }): ApiConfig {
  const url = (raw ?? '').trim().replace(/\/+$/, '');
  if (!url) return { ok: false, reason: 'API_URL is not set in .env.' };
  const m = /^(https?):\/\/([^\s/:]+)(:\d{1,5})?$/.exec(url);
  if (!m) return { ok: false, reason: 'API_URL must look like https://host or http://192.168.x.x:4000.' };
  const [, scheme, host] = m;
  if (scheme === 'https') return { ok: true, url };
  if (opts.allowInsecureLocal && LOCAL_HOST_RE.test(host ?? '')) return { ok: true, url };
  return {
    ok: false,
    reason: opts.allowInsecureLocal
      ? 'API_URL must use https:// unless it points at this computer or your local network.'
      : 'Release builds require an https:// API_URL.',
  };
}

/** Hex-encodes random bytes into an encryption key string (16 bytes → 32 chars, fits MMKV's AES-256 limit). */
export function toHexKey(bytes: Uint8Array): string {
  if (bytes.length < 16) throw new Error('Encryption key needs at least 16 random bytes');
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/** Per-account storage id, so one person's lists are never loaded for another account on the same phone. */
export function collectionStorageId(userId: string): string {
  if (!/^[A-Za-z0-9-]+$/.test(userId)) throw new Error('Unexpected user id format');
  return `cineshelf-collection-${userId}`;
}

export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Checks a password change before it is sent (the server applies the same rules). */
export function validatePasswordChange(email: string, input: PasswordChangeInput): string[] {
  const errors: string[] = [];
  if (input.currentPassword.length === 0) errors.push('Enter your current password.');
  // Same strength rules as sign-up, reusing them so the two can never drift apart.
  const rules = validateCredentials('signUp', { email, password: input.newPassword, confirmPassword: input.confirmPassword });
  errors.push(...rules.filter(e => !e.startsWith('Enter a valid email')));
  if (input.newPassword.length > 0 && input.newPassword === input.currentPassword) {
    errors.push('Choose a new password that is different from your current one.');
  }
  return errors.map(e => e.replace(/^Password /, 'New password ').replace('Passwords do not match.', 'The new passwords do not match.'));
}
