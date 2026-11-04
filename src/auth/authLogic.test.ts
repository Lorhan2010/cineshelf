// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import {
  collectionStorageId,
  friendlyAuthError,
  isValidEmail,
  normalizeEmail,
  parseApiUrl,
  toHexKey,
  validateCredentials,
  validatePasswordChange,
} from './authLogic';

describe('email', () => {
  it('normalizes case and whitespace', () => {
    expect(normalizeEmail('  Leo@Example.COM ')).toBe('leo@example.com');
  });

  it('accepts ordinary addresses and rejects typos', () => {
    expect(isValidEmail('leo@example.com')).toBe(true);
    expect(isValidEmail(' leo+films@mail.example.org ')).toBe(true);
    for (const bad of ['', 'leo', 'leo@', '@example.com', 'leo@example', 'le o@example.com']) {
      expect(isValidEmail(bad)).toBe(false);
    }
  });
});

describe('validateCredentials', () => {
  it('sign in only needs an email and a non-empty password', () => {
    expect(validateCredentials('signIn', { email: 'leo@example.com', password: 'x' })).toEqual([]);
    expect(validateCredentials('signIn', { email: 'nope', password: '' })).toEqual([
      'Enter a valid email address.',
      'Enter your password.',
    ]);
  });

  it('sign up enforces length, a letter and a number, and matching confirmation', () => {
    const ok = { email: 'leo@example.com', password: 'popcorn42', confirmPassword: 'popcorn42' };
    expect(validateCredentials('signUp', ok)).toEqual([]);
    expect(validateCredentials('signUp', { ...ok, password: 'short1', confirmPassword: 'short1' })).toContain(
      'Password must be at least 8 characters.',
    );
    expect(validateCredentials('signUp', { ...ok, password: 'onlyletters', confirmPassword: 'onlyletters' })).toContain(
      'Password must contain at least one letter and one number.',
    );
    expect(validateCredentials('signUp', { ...ok, confirmPassword: 'popcorn43' })).toContain('Passwords do not match.');
    const long = 'a1'.repeat(37);
    expect(validateCredentials('signUp', { ...ok, password: long, confirmPassword: long })).toContain(
      'Password must be at most 72 characters.',
    );
    expect(validateCredentials('signUp', { ...ok, password: ' popcorn42', confirmPassword: ' popcorn42' })).toContain(
      'Password cannot start or end with a space.',
    );
  });
});

describe('friendlyAuthError', () => {
  it('does not reveal whether an account exists on failed sign in', () => {
    expect(friendlyAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials', status: 400 })).toBe(
      'Email or password is incorrect.',
    );
  });

  it('maps known cases and hides raw server text otherwise', () => {
    expect(friendlyAuthError({ code: 'email_not_confirmed' })).toMatch(/Confirm your email/);
    expect(friendlyAuthError({ status: 429, message: 'rate limit' })).toMatch(/Too many attempts/);
    expect(friendlyAuthError({ message: 'Network request failed' })).toMatch(/internet connection/);
    expect(friendlyAuthError({ message: 'pq: relation "auth.users" does not exist' })).toBe('Something went wrong. Please try again.');
    expect(friendlyAuthError(undefined)).toBe('Something went wrong. Please try again.');
  });
});

describe('parseApiUrl', () => {
  const dev = { allowInsecureLocal: true };
  const release = { allowInsecureLocal: false };

  it('accepts HTTPS anywhere and trims trailing slashes', () => {
    expect(parseApiUrl(' https://api.example.com/ ', release)).toEqual({ ok: true, url: 'https://api.example.com' });
    expect(parseApiUrl('https://api.example.com:8443', release).ok).toBe(true);
  });

  it('allows plain http only in development and only to local addresses', () => {
    for (const local of ['http://localhost:4000', 'http://127.0.0.1:4000', 'http://10.0.2.2:4000', 'http://192.168.1.20:4000', 'http://172.20.0.5:4000']) {
      expect(parseApiUrl(local, dev).ok).toBe(true);
      expect(parseApiUrl(local, release).ok).toBe(false);
    }
    expect(parseApiUrl('http://api.example.com', dev).ok).toBe(false);
    expect(parseApiUrl('http://172.32.0.1:4000', dev).ok).toBe(false); // outside the private 172.16–31 range
  });

  it('rejects missing or malformed values', () => {
    expect(parseApiUrl(undefined, dev)).toEqual({ ok: false, reason: 'API_URL is not set in .env.' });
    expect(parseApiUrl('localhost:4000', dev).ok).toBe(false);
    expect(parseApiUrl('https://api.example.com/v1', dev).ok).toBe(false);
  });
});

describe('storage helpers', () => {
  it('hex-encodes 16 random bytes into a 32-char key', () => {
    const key = toHexKey(Uint8Array.from({ length: 16 }, (_, i) => i * 17));
    expect(key).toBe('00112233445566778899aabbccddeeff');
    expect(() => toHexKey(new Uint8Array(8))).toThrow();
  });

  it('gives each account its own storage id and rejects odd ids', () => {
    expect(collectionStorageId('8d0f-12ab')).toBe('cineshelf-collection-8d0f-12ab');
    expect(() => collectionStorageId('../other')).toThrow();
  });
});

describe('validatePasswordChange', () => {
  const ok = { currentPassword: 'popcorn42', newPassword: 'nachos2026', confirmPassword: 'nachos2026' };

  it('accepts a valid change', () => {
    expect(validatePasswordChange('leo@example.com', ok)).toEqual([]);
  });

  it('needs the current password, a strong new one, a match, and a real change', () => {
    expect(validatePasswordChange('leo@example.com', { ...ok, currentPassword: '' })).toContain('Enter your current password.');
    expect(validatePasswordChange('leo@example.com', { ...ok, newPassword: 'short1', confirmPassword: 'short1' })).toContain(
      'New password must be at least 8 characters.',
    );
    expect(validatePasswordChange('leo@example.com', { ...ok, confirmPassword: 'nachos2027' })).toContain('The new passwords do not match.');
    expect(validatePasswordChange('leo@example.com', { ...ok, newPassword: 'popcorn42', confirmPassword: 'popcorn42' })).toContain(
      'Choose a new password that is different from your current one.',
    );
  });

  it('maps a wrong password to a clear message', () => {
    expect(friendlyAuthError({ code: 'wrong_password', status: 403 })).toBe('That password is not correct.');
  });
});
