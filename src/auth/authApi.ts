// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: react-native-dotenv (MIT); react-native-get-random-values (MIT).
import 'react-native-get-random-values';
import { API_URL } from '@env';
import { parseApiUrl } from './authLogic';

/** Where the account server is. Development builds may use http:// on this PC / Wi-Fi; release builds need https://. */
export const apiConfig = parseApiUrl(API_URL, { allowInsecureLocal: __DEV__ });

export interface ApiUser {
  id: string;
  email: string;
}

export interface ApiError {
  status: number;
  code?: string;
  message: string;
}

const TIMEOUT_MS = 10_000;

/** Calls the account server. Throws an ApiError (status 0 = network/config problem). */
export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  opts: { body?: unknown; token?: string; timeoutMs?: number } = {},
): Promise<T> {
  if (!apiConfig.ok) throw { status: 0, code: 'not_configured', message: apiConfig.reason } satisfies ApiError;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(apiConfig.url + path, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw { status: 0, code: 'network', message: 'Network request failed' } satisfies ApiError;
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  if (!res.ok) {
    throw { status: res.status, code: data?.error?.code, message: data?.error?.message ?? `HTTP ${res.status}` } satisfies ApiError;
  }
  return data as T;
}

export const authApi = {
  signUp: (email: string, password: string) =>
    apiRequest<{ token: string; user: ApiUser }>('POST', '/auth/signup', { body: { email, password } }),
  signIn: (email: string, password: string) =>
    apiRequest<{ token: string; user: ApiUser }>('POST', '/auth/signin', { body: { email, password } }),
  me: (token: string) => apiRequest<{ user: ApiUser }>('GET', '/auth/me', { token }),
  signOut: (token: string) => apiRequest<void>('POST', '/auth/signout', { token, body: {} }),
  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiRequest<{ ok: true; otherSessionsEnded: number }>('POST', '/auth/password', { token, body: { currentPassword, newPassword } }),
  signOutAll: (token: string) => apiRequest<void>('POST', '/auth/signout-all', { token, body: {} }),
  deleteAccount: (token: string, password: string) => apiRequest<void>('DELETE', '/account', { token, body: { password } }),
};

/** URL of the signed-in user's photo; the version makes the image refresh whenever it changes. */
export function avatarUrl(version: string): string | null {
  return apiConfig.ok ? `${apiConfig.url}/profile/avatar?v=${encodeURIComponent(version)}` : null;
}

export function isApiError(e: unknown): e is ApiError {
  return typeof e === 'object' && e !== null && 'status' in e && 'message' in e;
}
