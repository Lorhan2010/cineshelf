// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: zustand (MIT).
import { create } from 'zustand';
import { closeUserCollection, deleteUserCollection, openUserCollection } from '../store/useCollection';
import { apiConfig, authApi, isApiError, type ApiUser } from './authApi';
import { friendlyAuthError, normalizeEmail, validateCredentials, validatePasswordChange, type AuthMode } from './authLogic';
import { clearSession, deleteCollectionKey, getOrCreateCollectionKey, loadSession, saveSession } from './secureStorage';

export type AuthStatus = 'loading' | 'misconfigured' | 'signedOut' | 'signedIn';

interface AuthStore {
  status: AuthStatus;
  email: string | null;
  setupProblem: string | null;
  /** Returns problems to show, or [] on success. */
  submit: (mode: AuthMode, email: string, password: string, confirmPassword?: string) => Promise<string[]>;
  signOut: () => Promise<void>;
  /** Returns problems to show, or [] when changed (other devices are signed out). */
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<string[]>;
  /** Ends every session of this account, on all devices. Returns an error message or null. */
  signOutEverywhere: () => Promise<string | null>;
  /** Deletes the account on the server and erases its data from this phone. Returns problems, or [] when done. */
  deleteAccount: (password: string) => Promise<string[]>;
}

let token: string | null = null; // in memory only while signed in; the durable copy is in the Keychain/Keystore
let userId: string | null = null;

/** The signed-in session token, for authenticated requests (null when signed out). */
export function currentToken(): string | null {
  return token;
}

export const useAuth = create<AuthStore>()(() => ({
  status: apiConfig.ok ? 'loading' : 'misconfigured',
  email: null,
  setupProblem: apiConfig.ok ? null : apiConfig.reason,

  submit: async (mode, rawEmail, password, confirmPassword) => {
    const errors = validateCredentials(mode, { email: rawEmail, password, confirmPassword });
    if (errors.length > 0) return errors;
    const email = normalizeEmail(rawEmail);
    try {
      const session = mode === 'signIn' ? await authApi.signIn(email, password) : await authApi.signUp(email, password);
      await saveSession(session);
      await enter(session.token, session.user);
      return [];
    } catch (e) {
      return [friendlyAuthError(isApiError(e) ? e : undefined)];
    }
  },

  signOut: async () => {
    const t = token;
    await leave();
    // Revoke on the server too; if it can't be reached the local copy is already gone.
    if (t) await authApi.signOut(t).catch(() => {});
  },

  changePassword: async (currentPassword, newPassword, confirmPassword) => {
    const email = useAuth.getState().email ?? '';
    const errors = validatePasswordChange(email, { currentPassword, newPassword, confirmPassword });
    if (errors.length > 0) return errors;
    if (!token) return ['You are signed out.'];
    try {
      await authApi.changePassword(token, currentPassword, newPassword);
      return [];
    } catch (e) {
      return [friendlyAuthError(isApiError(e) ? e : undefined)];
    }
  },

  signOutEverywhere: async () => {
    if (!token) return null;
    try {
      await authApi.signOutAll(token);
    } catch (e) {
      // Only give up if the server couldn't be told; otherwise this device signs out too.
      if (!(isApiError(e) && e.status === 401)) return friendlyAuthError(isApiError(e) ? e : undefined);
    }
    await leave();
    return null;
  },

  deleteAccount: async password => {
    if (!password) return ['Enter your password to confirm.'];
    if (!token || !userId) return ['You are signed out.'];
    try {
      await authApi.deleteAccount(token, password);
    } catch (e) {
      return [friendlyAuthError(isApiError(e) ? e : undefined)];
    }
    // The server copy is gone; now erase this phone's copy: the encrypted lists and their key.
    const id = userId;
    await leave();
    try {
      deleteUserCollection(id);
      await deleteCollectionKey(id);
    } catch {
      // the account is already deleted on the server; a leftover local file can no longer be decrypted without its key
    }
    return [];
  },
}));

/** Opens this account's encrypted lists, then shows the app. */
async function enter(t: string, user: ApiUser) {
  try {
    await openUserCollection(user.id, await getOrCreateCollectionKey(user.id));
  } catch {
    // Without the encryption key we can't open the user's data safely: sign out rather than show empty lists.
    await leave();
    throw { status: 0, message: 'Could not open your saved lists on this device.' };
  }
  token = t;
  userId = user.id;
  useAuth.setState({ status: 'signedIn', email: user.email });
}

async function leave() {
  token = null;
  userId = null;
  closeUserCollection();
  await clearSession().catch(() => {});
  useAuth.setState({ status: 'signedOut', email: null });
}

/**
 * At launch: reuse the saved session so the app opens offline, then confirm with the server in
 * the background. A revoked or expired session (401) signs you out right away.
 */
async function restore() {
  const saved = await loadSession();
  if (!saved) {
    useAuth.setState({ status: 'signedOut' });
    return;
  }
  try {
    await enter(saved.token, saved.user);
  } catch {
    return;
  }
  try {
    const { user } = await authApi.me(saved.token);
    if (user.id !== saved.user.id) await leave();
  } catch (e) {
    if (isApiError(e) && e.status === 401) await leave();
    // Network errors: stay signed in with the saved session; it's checked again next launch.
  }
}

if (apiConfig.ok) void restore();
