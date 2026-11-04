// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT); Node.js built-ins: node:http, node:net, node:sqlite.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SESSION_TTL_MS, createApp } from './app.ts';
import { openDatabase, queries } from './db.ts';
import { RateLimiter, hashPassword, hashToken, verifyPassword } from './security.ts';

let server: Server;
let db: DatabaseSync;
let base: string;
let clock: Date;

beforeEach(async () => {
  db = openDatabase(':memory:');
  clock = new Date('2026-11-03T12:00:00Z');
  server = createServer(createApp(queries(db), { now: () => clock }));
  await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise(r => server.close(r));
  db.close();
});

const post = (path: string, body: unknown, token?: string) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
const me = (token: string) => fetch(base + '/auth/me', { headers: { Authorization: `Bearer ${token}` } });

const LEO = { email: 'Leo@Example.com', password: 'popcorn42' };

describe('accounts', () => {
  it('signs up, reads the session, signs out, and the token stops working', async () => {
    const res = await post('/auth/signup', LEO);
    expect(res.status).toBe(201);
    const { token, user } = (await res.json()) as { token: string; user: { id: string; email: string } };
    expect(user.email).toBe('leo@example.com');
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    expect(await (await me(token)).json()).toEqual({ user });
    expect((await post('/auth/signout', {}, token)).status).toBe(204);
    expect((await me(token)).status).toBe(401);
  });

  it('signs in case-insensitively and rejects duplicates', async () => {
    await post('/auth/signup', LEO);
    expect((await post('/auth/signup', { ...LEO, email: 'leo@example.com' })).status).toBe(409);
    const res = await post('/auth/signin', { email: ' LEO@example.COM ', password: LEO.password });
    expect(res.status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await post('/auth/signup', LEO);
    const wrong = await post('/auth/signin', { email: LEO.email, password: 'popcorn43' });
    const unknown = await post('/auth/signin', { email: 'nobody@example.com', password: 'popcorn43' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it('enforces the same password rules as the app', async () => {
    const res = await post('/auth/signup', { email: 'a@example.com', password: 'short' });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('weak_password');
  });

  it('never stores passwords or tokens in plain text', async () => {
    const { token } = (await (await post('/auth/signup', LEO)).json()) as { token: string };
    const dump = JSON.stringify([db.prepare('SELECT * FROM users').all(), db.prepare('SELECT * FROM sessions').all()]);
    expect(dump).not.toContain(LEO.password);
    expect(dump).not.toContain(token);
    expect(dump).toContain(hashToken(token));
    expect(dump).toMatch(/scrypt\$32768\$8\$1\$/);
  });

  it('expires sessions after 30 days without use', async () => {
    const { token } = (await (await post('/auth/signup', LEO)).json()) as { token: string };
    clock = new Date(clock.getTime() + SESSION_TTL_MS - 1000);
    expect((await me(token)).status).toBe(200); // using it extends it
    clock = new Date(clock.getTime() + SESSION_TTL_MS - 1000);
    expect((await me(token)).status).toBe(200);
    clock = new Date(clock.getTime() + SESSION_TTL_MS + 1000);
    expect((await me(token)).status).toBe(401);
  });

  it('rate-limits password guessing on one account', async () => {
    await post('/auth/signup', LEO);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await post('/auth/signin', { email: LEO.email, password: `guess${i}xx` })).status);
    expect(statuses.slice(0, 10).every(s => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('rejects junk input', async () => {
    expect((await me('not-a-token')).status).toBe(401);
    expect((await fetch(base + '/auth/signin', { method: 'POST', body: 'x' })).status).toBe(415);
    expect((await post('/auth/signin', { email: 'a@b.co', password: 'x'.repeat(9000) })).status).toBe(413);
    expect((await post('/auth/signin', { email: 1, password: 2 })).status).toBe(400);
    expect((await fetch(base + '/nope')).status).toBe(404);
  });
});

describe('profile', () => {
  const send = (method: string, path: string, token: string, body?: unknown) =>
    fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  const signUp = async (email = LEO.email) =>
    ((await (await post('/auth/signup', { ...LEO, email })).json()) as { token: string }).token;
  // Smallest valid PNG header + a few bytes; the server only checks the signature.
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

  it('starts empty with email and member-since filled in', async () => {
    const token = await signUp();
    const { profile } = (await (await send('GET', '/profile', token)).json()) as { profile: Record<string, unknown> };
    expect(profile).toEqual({
      email: 'leo@example.com',
      memberSince: clock.toISOString(),
      displayName: '',
      bio: '',
      location: '',
      favoriteGenres: [],
      accent: 'sunset',
      avatarVersion: null,
    });
  });

  it('saves cleaned details and rejects invalid ones', async () => {
    const token = await signUp();
    const ok = await send('PUT', '/profile', token, {
      displayName: '  Leo  F ',
      bio: 'Sci-fi fan',
      location: 'Lisbon',
      favoriteGenres: ['Science Fiction', 'Drama'],
      accent: 'ocean',
    });
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { profile: { displayName: string; accent: string } }).profile).toMatchObject({
      displayName: 'Leo F',
      accent: 'ocean',
    });
    const bad = await send('PUT', '/profile', token, { ...emptyProfile(), favoriteGenres: ['Anime'], accent: 'neon' });
    expect(bad.status).toBe(400);
    const again = (await (await send('GET', '/profile', token)).json()) as { profile: { accent: string } };
    expect(again.profile.accent).toBe('ocean'); // the bad request changed nothing
  });

  it('uploads, serves and removes a photo, checking the real file type', async () => {
    const token = await signUp();
    const up = await send('PUT', '/profile/avatar', token, { imageBase64: PNG.toString('base64') });
    expect(up.status).toBe(200);
    const { profile } = (await up.json()) as { profile: { avatarVersion: string } };
    expect(profile.avatarVersion).toMatch(/^[a-z0-9]+$/);

    const img = await send('GET', '/profile/avatar', token);
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/png');
    expect(img.headers.get('cache-control')).toBe('private, max-age=86400');
    expect(Buffer.from(await img.arrayBuffer()).equals(PNG)).toBe(true);

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect((await send('PUT', '/profile/avatar', token, { imageBase64: svg.toString('base64') })).status).toBe(415);
    expect((await send('PUT', '/profile/avatar', token, { imageBase64: 'not base64!' })).status).toBe(400);
    const huge = Buffer.concat([PNG, Buffer.alloc(1_000_001)]);
    expect((await send('PUT', '/profile/avatar', token, { imageBase64: huge.toString('base64') })).status).toBe(413);

    expect((await send('DELETE', '/profile/avatar', token)).status).toBe(200);
    expect((await send('GET', '/profile/avatar', token)).status).toBe(404);
  });

  it('keeps every account to its own profile and requires sign-in', async () => {
    const leo = await signUp();
    const ana = await signUp('ana@example.com');
    await send('PUT', '/profile', leo, { ...emptyProfile(), displayName: 'Leo' });
    await send('PUT', '/profile/avatar', leo, { imageBase64: PNG.toString('base64') });
    const anaProfile = (await (await send('GET', '/profile', ana)).json()) as { profile: { displayName: string; avatarVersion: null } };
    expect(anaProfile.profile).toMatchObject({ displayName: '', avatarVersion: null });
    expect((await send('GET', '/profile/avatar', ana)).status).toBe(404);
    expect((await fetch(base + '/profile')).status).toBe(401);
    expect((await fetch(base + '/profile/avatar')).status).toBe(401);
  });

  function emptyProfile() {
    return { displayName: '', bio: '', location: '', favoriteGenres: [], accent: 'sunset' };
  }
});

describe('account security', () => {
  const call = (method: string, path: string, token: string, body?: unknown) =>
    fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  const signIn = async (password = LEO.password) =>
    ((await (await post('/auth/signin', { email: LEO.email, password })).json()) as { token: string }).token;

  it('changes the password, keeps this session and signs out every other device', async () => {
    await post('/auth/signup', LEO);
    const phone = await signIn();
    const laptop = await signIn(); // e.g. a stolen session somewhere else
    const res = await call('POST', '/auth/password', phone, { currentPassword: LEO.password, newPassword: 'nachos2026' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, otherSessionsEnded: 2 }); // the sign-up session + the laptop
    expect((await me(phone)).status).toBe(200);
    expect((await me(laptop)).status).toBe(401);
    expect((await post('/auth/signin', { email: LEO.email, password: LEO.password })).status).toBe(401);
    expect((await post('/auth/signin', { email: LEO.email, password: 'nachos2026' })).status).toBe(200);
  });

  it('refuses a wrong current password (403, so the app does not treat it as signed out) and weak new ones', async () => {
    const token = ((await (await post('/auth/signup', LEO)).json()) as { token: string }).token;
    const wrong = await call('POST', '/auth/password', token, { currentPassword: 'nope', newPassword: 'nachos2026' });
    expect(wrong.status).toBe(403);
    expect(((await wrong.json()) as { error: { code: string } }).error.code).toBe('wrong_password');
    expect((await call('POST', '/auth/password', token, { currentPassword: LEO.password, newPassword: 'short' })).status).toBe(400);
    expect((await call('POST', '/auth/password', token, { currentPassword: LEO.password, newPassword: LEO.password })).status).toBe(400);
    expect((await me(token)).status).toBe(200); // still signed in
  });

  it('signs out on every device at once', async () => {
    await post('/auth/signup', LEO);
    const a = await signIn();
    const b = await signIn();
    expect((await call('POST', '/auth/signout-all', a)).status).toBe(204);
    expect((await me(a)).status).toBe(401);
    expect((await me(b)).status).toBe(401);
  });

  it('deletes the account with its sessions, profile and photo — only with the password', async () => {
    const token = ((await (await post('/auth/signup', LEO)).json()) as { token: string }).token;
    await call('PUT', '/profile', token, { displayName: 'Leo', bio: '', location: '', favoriteGenres: [], accent: 'ocean' });
    expect((await call('DELETE', '/account', token, { password: 'wrong' })).status).toBe(403);
    expect((await call('DELETE', '/account', token, { password: LEO.password })).status).toBe(204);
    expect((await me(token)).status).toBe(401);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM profiles').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM sessions').get()).toEqual({ n: 0 });
    expect((await post('/auth/signup', LEO)).status).toBe(201); // the email is free again
  });
});

describe('security helpers', () => {
  it('hashes passwords with a random salt and verifies them', async () => {
    const a = await hashPassword('popcorn42');
    const b = await hashPassword('popcorn42');
    expect(a).not.toBe(b);
    expect(await verifyPassword('popcorn42', a)).toBe(true);
    expect(await verifyPassword('popcorn43', a)).toBe(false);
    expect(await verifyPassword('popcorn42', 'garbage')).toBe(false);
  });

  it('rate limiter allows `limit` hits per window, then resets', () => {
    let t = 0;
    const rl = new RateLimiter(2, 1000, () => t);
    expect([rl.hit('k'), rl.hit('k'), rl.hit('k')]).toEqual([true, true, false]);
    t = 1000;
    expect(rl.hit('k')).toBe(true);
  });
});
