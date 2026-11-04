// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: zustand (MIT).
import { create } from 'zustand';
import { apiRequest, isApiError } from '../auth/authApi';
import { currentToken, useAuth } from '../auth/useAuth';
import { GENRES } from '../data/types';
import { ACCENT_IDS, isAccentId } from '../ui/palette';
import { useAppearance } from '../ui/theme';
import { friendlyProfileError, validateProfile, type Profile, type ProfileInput } from './profileLogic';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface ProfileStore {
  status: LoadStatus;
  profile: Profile | null;
  error: string | null;
  load: () => Promise<void>;
  /** Returns problems to show, or [] when saved. */
  save: (input: ProfileInput) => Promise<string[]>;
  /** base64 JPEG/PNG/WebP from the image picker. Returns an error message or null. */
  uploadAvatar: (imageBase64: string) => Promise<string | null>;
  removeAvatar: () => Promise<string | null>;
}

const RULES = { genres: GENRES, accents: ACCENT_IDS };

async function call(method: 'GET' | 'PUT' | 'DELETE', path: string, body?: unknown) {
  const token = currentToken();
  if (!token) throw { status: 401, message: 'Signed out' };
  try {
    const { profile } = await apiRequest<{ profile: Profile }>(method, path, { token, body, timeoutMs: 20_000 });
    return profile;
  } catch (e) {
    // The server no longer accepts this session (revoked/expired): sign out everywhere in the app.
    if (isApiError(e) && e.status === 401) void useAuth.getState().signOut();
    throw e;
  }
}

function applyProfile(profile: Profile) {
  if (isAccentId(profile.accent)) useAppearance.getState().setAccent(profile.accent);
  useProfile.setState({ profile, status: 'ready', error: null });
}

export const useProfile = create<ProfileStore>()((set, get) => ({
  status: 'idle',
  profile: null,
  error: null,

  load: async () => {
    if (get().status === 'loading') return;
    set({ status: 'loading', error: null });
    try {
      applyProfile(await call('GET', '/profile'));
    } catch (e) {
      set({ status: 'error', error: friendlyProfileError(isApiError(e) ? e : undefined) });
    }
  },

  save: async input => {
    const result = validateProfile(input, RULES);
    if (!result.ok) return result.errors;
    const previousAccent = useAppearance.getState().accent;
    if (isAccentId(result.value.accent)) useAppearance.getState().setAccent(result.value.accent); // show it right away
    try {
      applyProfile(await call('PUT', '/profile', result.value));
      return [];
    } catch (e) {
      useAppearance.getState().setAccent(previousAccent);
      return [friendlyProfileError(isApiError(e) ? e : undefined)];
    }
  },

  uploadAvatar: async imageBase64 => {
    try {
      applyProfile(await call('PUT', '/profile/avatar', { imageBase64 }));
      return null;
    } catch (e) {
      return friendlyProfileError(isApiError(e) ? e : undefined);
    }
  },

  removeAvatar: async () => {
    try {
      applyProfile(await call('DELETE', '/profile/avatar'));
      return null;
    } catch (e) {
      return friendlyProfileError(isApiError(e) ? e : undefined);
    }
  },
}));

// Load the profile after sign-in; forget it on sign-out so the next account never sees it.
useAuth.subscribe((state, prev) => {
  if (state.status === prev.status) return;
  if (state.status === 'signedIn') void useProfile.getState().load();
  else useProfile.setState({ status: 'idle', profile: null, error: null });
});
if (useAuth.getState().status === 'signedIn') void useProfile.getState().load();
