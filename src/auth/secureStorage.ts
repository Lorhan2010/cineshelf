// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react-native-keychain (MIT).
import * as Keychain from 'react-native-keychain';
import { toHexKey } from './authLogic';

// Secrets (the session token and each account's database key) live in the iOS Keychain /
// Android Keystore, never in plain files. "This device only" keeps them out of backups,
// so a restored or cloned backup cannot reuse a session.
const OPTIONS = {
  accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  storage: Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH,
} as const;

const service = (key: string) => `com.cineshelf.${key}`;

// Installed globally by react-native-get-random-values (imported first in authApi.ts); RN's types don't declare it.
declare const crypto: { getRandomValues<T extends Uint8Array>(array: T): T };

async function read(key: string): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({ service: service(key) });
    return result ? result.password : null;
  } catch {
    // Keystore entries can become unreadable (e.g. after the device lock is removed). Treat as signed out.
    return null;
  }
}

async function write(key: string, value: string): Promise<void> {
  await Keychain.setGenericPassword('cineshelf', value, { ...OPTIONS, service: service(key) });
}

async function remove(key: string): Promise<void> {
  await Keychain.resetGenericPassword({ service: service(key) });
}

export interface StoredSession {
  token: string;
  user: { id: string; email: string };
}

const SESSION = 'session';

export async function loadSession(): Promise<StoredSession | null> {
  const raw = await read(SESSION);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as StoredSession;
    return typeof s.token === 'string' && typeof s.user?.id === 'string' ? s : null;
  } catch {
    return null;
  }
}

export const saveSession = (s: StoredSession) => write(SESSION, JSON.stringify(s));
export const clearSession = () => remove(SESSION);

/** Forgets this account's database key (after the account is deleted, its data can never be decrypted again). */
export const deleteCollectionKey = (userId: string) => remove(`collection-key.${userId}`);

/** Returns this account's database encryption key, creating a random one on first use. */
export async function getOrCreateCollectionKey(userId: string): Promise<string> {
  const name = `collection-key.${userId}`;
  const existing = await read(name);
  if (existing) return existing;
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes); // native CSPRNG via react-native-get-random-values
  const key = toHexKey(bytes);
  await write(name, key);
  return key;
}
