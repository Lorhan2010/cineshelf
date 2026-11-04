// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: Node.js built-ins: node:crypto, node:http.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import { normalizeEmail, validateCredentials, validatePasswordChange } from '../src/auth/authLogic.ts';
import { TMDB_ATTRIBUTION, WIKIDATA_ATTRIBUTION, parseCatalogQuery } from '../src/catalog/catalogLogic.ts';
import { GENRES } from '../src/data/types.ts';
import { MAX_AVATAR_BYTES, sniffImageType, validateProfile, type Profile } from '../src/profile/profileLogic.ts';
import { ACCENT_IDS, DEFAULT_ACCENT } from '../src/ui/palette.ts';
import { TMDB_CACHE_DAYS, type CatalogQueries, type TmdbRef } from './catalog.ts';
import type { ProfileRow, Queries } from './db.ts';
import type { TmdbClient } from './tmdb.ts';
import { RateLimiter, getDummyHash, hashPassword, hashToken, newSessionToken, newUserId, verifyPassword } from './security.ts';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days, extended while the app is used
const MAX_BODY_BYTES = 8 * 1024;
// Base64 is 4/3 the size of the bytes, plus a little room for the JSON wrapper.
const MAX_AVATAR_BODY_BYTES = Math.ceil((MAX_AVATAR_BYTES * 4) / 3) + 1024;
const PROFILE_RULES = { genres: GENRES, accents: ACCENT_IDS };

function toProfile(row: ProfileRow): Profile {
  let favoriteGenres: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.favorite_genres ?? '[]');
    if (Array.isArray(parsed)) favoriteGenres = parsed.filter((g): g is string => typeof g === 'string');
  } catch {
    // stored value is always written by saveProfile; ignore corruption rather than failing the request
  }
  return {
    email: row.email,
    memberSince: row.created_at,
    displayName: row.display_name ?? '',
    bio: row.bio ?? '',
    location: row.location ?? '',
    favoriteGenres,
    accent: row.accent ?? DEFAULT_ACCENT,
    avatarVersion: row.avatar_version,
  };
}

export interface AppOptions {
  now?: () => Date;
  log?: (line: string) => void;
  catalog?: CatalogQueries;
  tmdb?: TmdbClient;
}

class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * The CineShelf account API:
 *   POST /auth/signup  {email, password}  → 201 {token, user}
 *   POST /auth/signin  {email, password}  → 200 {token, user}
 *   GET  /auth/me      (Bearer token)     → 200 {user}
 *   POST /auth/signout (Bearer token)     → 204
 *   POST /auth/password {currentPassword, newPassword} → 200 (other sessions signed out)
 *   POST /auth/signout-all                → 204 (every device)
 *   DELETE /account {password}            → 204 (account, sessions, profile and photo erased)
 *   GET  /health                          → 200 {ok: true}
 *   GET  /catalog                         → 200 {films, series, posters, importedAt, credits}
 *   GET  /films?kind=film|series&q=&genre=&sort=&offset=&limit= → 200 {films, total, offset, nextOffset}
 *   POST /films/match {films: [{title, year}]} → 200 {matches}  (catalog films for built-in / own films)
 *   GET  /films/:id                       → 200 {film}   (id like wd-Q25188)
 *   GET  /profile                         → 200 {profile}
 *   PUT  /profile        {displayName, bio, location, favoriteGenres, accent} → 200 {profile}
 *   PUT  /profile/avatar {imageBase64}    → 200 {profile}   (JPEG/PNG/WebP, ≤ 1 MB)
 *   GET  /profile/avatar                  → the photo bytes
 *   DELETE /profile/avatar                → 200 {profile}
 *   (all /profile routes need the Bearer token and only ever touch the caller's own profile)
 * Errors: {error: {code, message}}.
 */
export function createApp(q: Queries, opts: AppOptions = {}) {
  const now = opts.now ?? (() => new Date());
  const log = opts.log ?? (() => {});
  const nowMs = () => now().getTime();

  // Per IP and per email, so one attacker can't guess passwords for many accounts or one account from many tries.
  const signInByIp = new RateLimiter(30, 15 * 60_000, nowMs);
  const signInByEmail = new RateLimiter(10, 15 * 60_000, nowMs);
  const signUpByIp = new RateLimiter(10, 60 * 60_000, nowMs);
  const avatarByUser = new RateLimiter(30, 60 * 60_000, nowMs);
  const sensitiveByUser = new RateLimiter(10, 15 * 60_000, nowMs); // password re-checks

  const catalog = opts.catalog;
  const tmdb = opts.tmdb;
  const browseByUser = new RateLimiter(600, 60_000, nowMs); // generous: ~10 pages a second

  // Posters missing from the cache are looked up in the background, one request per film at a time.
  const inFlight = new Set<string>();
  function warmTmdb(refs: readonly TmdbRef[]) {
    if (!catalog || !tmdb?.configured) return;
    for (const { media, tmdbId } of refs) {
      const key = `${media}:${tmdbId}`;
      if (inFlight.has(key)) continue;
      inFlight.add(key);
      void tmdb
        .details(media, tmdbId)
        .then(d => d && catalog.saveTmdb(media, tmdbId, d, now()))
        .catch(e => log(`tmdb lookup failed: ${(e as Error).message}`))
        .finally(() => inFlight.delete(key));
    }
  }

  function currentProfile(userId: string): Profile {
    const row = q.findProfile(userId);
    if (!row) throw new HttpError(401, 'session_expired', 'Account no longer exists.');
    return toProfile(row);
  }

  async function startSession(user: { id: string; email: string }) {
    const token = newSessionToken();
    const t = now();
    q.createSession(hashToken(token), user.id, t, new Date(t.getTime() + SESSION_TTL_MS));
    return { token, user: { id: user.id, email: user.email } };
  }

  function requireSession(req: IncomingMessage) {
    const header = req.headers.authorization ?? '';
    const match = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(header);
    if (!match) throw new HttpError(401, 'not_signed_in', 'Missing or malformed session token.');
    const tokenHash = hashToken(match[1]!);
    const user = q.findSessionUser(tokenHash, now());
    if (!user) throw new HttpError(401, 'session_expired', 'Session expired or signed out.');
    return { tokenHash, user };
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    const ip = req.socket.remoteAddress ?? 'unknown'; // X-Forwarded-For is ignored: it can be forged
    const path = (req.url ?? '/').split('?')[0] ?? '/';

    if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true });

    if (req.method === 'POST' && path === '/auth/signup') {
      if (!signUpByIp.hit(ip)) throw new HttpError(429, 'over_request_rate_limit', 'Too many sign-ups. Try again later.');
      const { email, password } = credentialsFrom(await readJson(req));
      const problems = validateCredentials('signUp', { email, password, confirmPassword: password });
      if (problems.length > 0) {
        const code = problems.some(p => p.toLowerCase().includes('password')) ? 'weak_password' : 'invalid_input';
        throw new HttpError(400, code, problems.join(' '));
      }
      const normalized = normalizeEmail(email);
      const user = { id: newUserId(), email: normalized };
      if (!q.createUser(user.id, normalized, await hashPassword(password), now())) {
        throw new HttpError(409, 'user_already_exists', 'An account with this email already exists.');
      }
      return send(res, 201, await startSession(user));
    }

    if (req.method === 'POST' && path === '/auth/signin') {
      const { email, password } = credentialsFrom(await readJson(req));
      const normalized = normalizeEmail(email);
      if (!signInByIp.hit(ip) || !signInByEmail.hit(normalized)) {
        throw new HttpError(429, 'over_request_rate_limit', 'Too many attempts. Try again later.');
      }
      const user = q.findUserByEmail(normalized);
      // Always run one password check, so unknown emails take as long as wrong passwords.
      const ok = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()));
      if (!user || !ok) throw new HttpError(401, 'invalid_credentials', 'Invalid login credentials.');
      return send(res, 200, await startSession(user));
    }

    if (req.method === 'GET' && path === '/auth/me') {
      const { tokenHash, user } = requireSession(req);
      q.extendSession(tokenHash, new Date(now().getTime() + SESSION_TTL_MS));
      return send(res, 200, { user });
    }

    if (req.method === 'POST' && path === '/auth/signout') {
      const { tokenHash } = requireSession(req);
      q.deleteSession(tokenHash);
      res.writeHead(204, SECURITY_HEADERS).end();
      return;
    }

    // ---------- Account security (all need the session AND, where it matters, the password) ----------

    if (req.method === 'POST' && path === '/auth/password') {
      const { tokenHash, user } = requireSession(req);
      if (!sensitiveByUser.hit(user.id)) throw new HttpError(429, 'over_request_rate_limit', 'Too many attempts. Try again later.');
      const body = (await readJson(req)) as { currentPassword?: unknown; newPassword?: unknown } | null;
      const current = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
      const next = typeof body?.newPassword === 'string' ? body.newPassword : '';
      if (current.length > 1024 || next.length > 1024) throw new HttpError(400, 'invalid_input', 'Input too long.');
      const row = q.findUserById(user.id);
      // 403, not 401: a typo must not look like an expired session (the app signs out on 401).
      if (!row || !(await verifyPassword(current, row.password_hash))) {
        throw new HttpError(403, 'wrong_password', 'Current password is incorrect.');
      }
      const problems = validatePasswordChange(row.email, { currentPassword: current, newPassword: next, confirmPassword: next });
      if (problems.length > 0) throw new HttpError(400, 'weak_password', problems.join(' '));
      // A stolen session elsewhere stops working the moment the password changes.
      const ended = q.changePassword(user.id, await hashPassword(next), tokenHash);
      return send(res, 200, { ok: true, otherSessionsEnded: ended });
    }

    if (req.method === 'POST' && path === '/auth/signout-all') {
      const { user } = requireSession(req);
      q.deleteAllSessions(user.id);
      res.writeHead(204, SECURITY_HEADERS).end();
      return;
    }

    if (req.method === 'DELETE' && path === '/account') {
      const { user } = requireSession(req);
      if (!sensitiveByUser.hit(user.id)) throw new HttpError(429, 'over_request_rate_limit', 'Too many attempts. Try again later.');
      const body = (await readJson(req)) as { password?: unknown } | null;
      const password = typeof body?.password === 'string' ? body.password.slice(0, 1024) : '';
      const row = q.findUserById(user.id);
      if (!row || !(await verifyPassword(password, row.password_hash))) {
        throw new HttpError(403, 'wrong_password', 'Password is incorrect.');
      }
      q.deleteUser(user.id); // sessions, profile and photo are removed with it (ON DELETE CASCADE)
      res.writeHead(204, SECURITY_HEADERS).end();
      return;
    }

    // ---------- Film catalog ----------

    if (path === '/catalog' && req.method === 'GET') {
      requireSession(req);
      if (!catalog) throw new HttpError(404, 'not_found', 'No catalog.');
      const info = catalog.info();
      return send(res, 200, {
        films: info.films,
        series: info.series,
        posters: info.posters,
        importedAt: info.meta.imported_at ?? null,
        credits: [WIKIDATA_ATTRIBUTION, TMDB_ATTRIBUTION],
      });
    }

    if (path === '/films' && req.method === 'GET') {
      const { user } = requireSession(req);
      if (!catalog) throw new HttpError(404, 'not_found', 'No catalog.');
      if (!browseByUser.hit(user.id)) throw new HttpError(429, 'over_request_rate_limit', 'Too many requests.');
      const query = parseCatalogQuery(new URL(req.url ?? '/', 'http://x').searchParams, GENRES);
      const { films, total, missingTmdb } = catalog.list(query);
      warmTmdb(missingTmdb);
      const nextOffset = query.offset + films.length < total ? query.offset + films.length : null;
      return send(res, 200, { films, total, offset: query.offset, nextOffset });
    }

    if (path === '/films/match' && req.method === 'POST') {
      const { user } = requireSession(req);
      if (!catalog) throw new HttpError(404, 'not_found', 'No catalog.');
      if (!browseByUser.hit(user.id)) throw new HttpError(429, 'over_request_rate_limit', 'Too many requests.');
      const body = (await readJson(req, 64 * 1024)) as { films?: unknown } | null;
      const wanted = Array.isArray(body?.films) ? body.films.slice(0, 500) : [];
      const matches = wanted.map(w => {
        const { title, year } = (w ?? {}) as { title?: unknown; year?: unknown };
        return typeof title === 'string' && typeof year === 'number' ? catalog.match(title.slice(0, 300), year) : null;
      });
      warmTmdb(matches.flatMap(m => (m?.tmdb && m.fetchedAt === null ? [m.tmdb] : [])));
      return send(res, 200, { matches: matches.map(m => m?.film ?? null) });
    }

    const filmMatch = /^\/films\/(wd-Q[0-9]{1,12})$/.exec(path);
    if (filmMatch && req.method === 'GET') {
      requireSession(req);
      if (!catalog) throw new HttpError(404, 'not_found', 'No catalog.');
      let found = catalog.get(filmMatch[1]!);
      if (!found) throw new HttpError(404, 'not_found', 'No such film.');
      const stale = !found.fetchedAt || nowMs() - Date.parse(found.fetchedAt) > TMDB_CACHE_DAYS * 86_400_000;
      if (found.tmdb && stale && tmdb?.configured) {
        const { media, tmdbId } = found.tmdb;
        const details = await tmdb.details(media, tmdbId);
        if (details) {
          catalog.saveTmdb(media, tmdbId, details, now());
          found = catalog.get(filmMatch[1]!) ?? found;
        }
      }
      return send(res, 200, { film: found.film });
    }

    // ---------- Profile ----------

    if (path === '/profile' && req.method === 'GET') {
      const { user } = requireSession(req);
      return send(res, 200, { profile: currentProfile(user.id) });
    }

    if (path === '/profile' && req.method === 'PUT') {
      const { user } = requireSession(req);
      const body = (await readJson(req)) as Record<string, unknown> | null;
      const result = validateProfile(body && typeof body === 'object' ? body : {}, PROFILE_RULES);
      if (!result.ok) throw new HttpError(400, 'invalid_input', result.errors.join(' '));
      q.saveProfile(user.id, result.value, now());
      return send(res, 200, { profile: currentProfile(user.id) });
    }

    if (path === '/profile/avatar' && req.method === 'PUT') {
      const { user } = requireSession(req);
      if (!avatarByUser.hit(user.id)) throw new HttpError(429, 'over_request_rate_limit', 'Too many photo uploads. Try again later.');
      const body = (await readJson(req, MAX_AVATAR_BODY_BYTES)) as { imageBase64?: unknown } | null;
      const b64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.replace(/\s+/g, '') : '';
      if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new HttpError(400, 'invalid_image', 'Expected a base64 image.');
      const bytes = Buffer.from(b64, 'base64');
      if (bytes.length > MAX_AVATAR_BYTES) throw new HttpError(413, 'image_too_large', 'Photo is larger than 1 MB.');
      const type = sniffImageType(bytes);
      if (!type) throw new HttpError(415, 'invalid_image', 'Only JPEG, PNG or WebP photos are accepted.');
      q.saveAvatar(user.id, bytes, type, `${nowMs().toString(36)}${randomBytes(3).toString('hex')}`, now());
      return send(res, 200, { profile: currentProfile(user.id) });
    }

    if (path === '/profile/avatar' && req.method === 'DELETE') {
      const { user } = requireSession(req);
      q.removeAvatar(user.id, now());
      return send(res, 200, { profile: currentProfile(user.id) });
    }

    if (path === '/profile/avatar' && req.method === 'GET') {
      const { user } = requireSession(req);
      const avatar = q.findAvatar(user.id);
      if (!avatar) throw new HttpError(404, 'not_found', 'No photo.');
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        // The app requests ?v=<version>, so a cached copy is never stale. Only this device may cache it.
        'Cache-Control': 'private, max-age=86400',
        'Content-Type': avatar.avatar_type,
        'Content-Length': String(avatar.avatar.length),
        'Content-Security-Policy': "default-src 'none'",
        ETag: `"${avatar.avatar_version}"`,
      });
      res.end(Buffer.from(avatar.avatar));
      return;
    }

    throw new HttpError(404, 'not_found', 'Not found.');
  }

  return async function handler(req: IncomingMessage, res: ServerResponse) {
    const started = Date.now();
    try {
      await route(req, res);
    } catch (e) {
      if (e instanceof HttpError) {
        send(res, e.status, { error: { code: e.code, message: e.message } });
      } else {
        log(`internal error: ${(e as Error).stack ?? String(e)}`);
        send(res, 500, { error: { code: 'internal', message: 'Internal server error.' } });
      }
    } finally {
      // Method, path and status only: never bodies, emails, passwords or tokens.
      log(`${req.method} ${(req.url ?? '').split('?')[0]} ${res.statusCode} ${Date.now() - started}ms`);
    }
  };
}

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
} as const;

function send(res: ServerResponse, status: number, body: unknown) {
  if (res.headersSent) return;
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function credentialsFrom(body: unknown): { email: string; password: string } {
  const b = body as { email?: unknown; password?: unknown } | null;
  if (!b || typeof b.email !== 'string' || typeof b.password !== 'string') {
    throw new HttpError(400, 'invalid_input', 'Expected JSON with "email" and "password" strings.');
  }
  if (b.email.length > 254 || b.password.length > 1024) throw new HttpError(400, 'invalid_input', 'Input too long.');
  return { email: b.email, password: b.password };
}

async function readJson(req: IncomingMessage, maxBytes: number = MAX_BODY_BYTES): Promise<unknown> {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) {
    throw new HttpError(415, 'invalid_input', 'Send JSON (Content-Type: application/json).');
  }
  if (Number(req.headers['content-length'] ?? 0) > maxBytes) throw new HttpError(413, 'invalid_input', 'Request body too large.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) throw new HttpError(413, 'invalid_input', 'Request body too large.');
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_input', 'Malformed JSON.');
  }
}
