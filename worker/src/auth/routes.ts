import type { DbUser, Env } from '../types';
import {
  hashPassword,
  randomHex,
  sha256Hex,
  signJwt,
  verifyPassword,
} from '../utils/crypto';
import {
  buildSessionCookie,
  clearSessionCookie,
  errorResponse,
  jsonResponse,
} from '../utils/http';
import { nowIso } from '../utils/date';
import { authenticateRequest, getJwtSecret, sanitizeUser } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';

const ALLOWED_AVATARS = new Set([
  'prism-gold',
  'crimson-ace',
  'emerald-pulse',
  'violet-nova',
  'cyber-cyan',
  'solar-flare',
  'obsidian-star',
  'aurora-mint',
]);

export async function handleAuthRoutes(
  request: Request,
  env: Env,
  path: string
): Promise<Response | null> {
  const isProd = env.ENVIRONMENT === 'production';

  if (path === '/api/auth/register' && request.method === 'POST') {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return errorResponse('Too many registration attempts. Please wait a minute.', 429, 'RATE_LIMITED');
    }

    const body = await request.json().catch(() => null) as {
      username?: string;
      email?: string;
      password?: string;
    } | null;

    const username = body?.username?.trim() || '';
    const email = body?.email?.trim().toLowerCase() || '';
    const password = body?.password || '';

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      return errorResponse('Username must be 3–24 characters (letters, numbers, underscores).', 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return errorResponse('Please provide a valid email address.', 400);
    }
    if (password.length < 8 || password.length > 128) {
      return errorResponse('Password must be between 8 and 128 characters.', 400);
    }

    const existing = await env.DB.prepare(
      'SELECT id FROM users WHERE email = ? OR LOWER(username) = LOWER(?)'
    )
      .bind(email, username)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse('An account with that email or username already exists.', 409, 'DUPLICATE_USER');
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const clientSeed = randomHex(16); // 32-char unique player seed
    const createdAt = nowIso();
    const starterCoins = 100;

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, email, password_hash, username, avatar, total_score, role, status, client_seed, created_at)
         VALUES (?, ?, ?, ?, 'prism-gold', ?, 'player', 'active', ?, ?)`
      ).bind(userId, email, passwordHash, username, starterCoins, clientSeed, createdAt),
      env.DB.prepare(
        `INSERT INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
         VALUES (?, ?, 'starter_bonus', ?, ?, ?)`
      ).bind(crypto.randomUUID(), userId, starterCoins, `starter:${userId}`, createdAt),
    ]);

    const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<DbUser>();

    if (!user) {
      return errorResponse('Failed to create user', 500);
    }

    const token = await signJwt(
      { sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 },
      getJwtSecret(env)
    );

    return jsonResponse(
      { user: sanitizeUser(user), token, message: 'Account created successfully' },
      201,
      { 'Set-Cookie': buildSessionCookie(token, isProd) }
    );
  }

  if (path === '/api/auth/login' && request.method === 'POST') {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return errorResponse('Too many login attempts. Please try again shortly.', 429, 'RATE_LIMITED');
    }

    const body = await request.json().catch(() => null) as {
      email?: string;
      password?: string;
    } | null;

    const email = body?.email?.trim().toLowerCase() || '';
    const password = body?.password || '';

    if (!email || !password) {
      return errorResponse('Email and password are required.', 400);
    }

    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
      .bind(email)
      .first<DbUser>();

    if (!user || !user.password_hash) {
      return errorResponse('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return errorResponse('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.status === 'suspended') {
      return errorResponse('Your account is suspended.', 403, 'ACCOUNT_SUSPENDED');
    }

    if (!user.client_seed) {
      const seed = randomHex(16);
      await env.DB.prepare('UPDATE users SET client_seed = ? WHERE id = ?').bind(seed, user.id).run();
      user.client_seed = seed;
    }

    const token = await signJwt(
      { sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 },
      getJwtSecret(env)
    );

    return jsonResponse(
      { user: sanitizeUser(user), token },
      200,
      { 'Set-Cookie': buildSessionCookie(token, isProd) }
    );
  }

  if (path === '/api/auth/firebase' && request.method === 'POST') {
    const body = await request.json().catch(() => null) as { idToken?: string } | null;
    const idToken = body?.idToken?.trim() || '';
    if (!idToken) {
      return errorResponse('Firebase ID token is required.', 400);
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!verifyRes.ok) {
      return errorResponse('Invalid Firebase ID token.', 401, 'INVALID_FIREBASE_TOKEN');
    }

    const claims = (await verifyRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      aud?: string;
    };

    if (env.FIREBASE_PROJECT_ID && claims.aud !== env.FIREBASE_PROJECT_ID) {
      return errorResponse('Firebase token audience mismatch.', 401, 'INVALID_FIREBASE_AUDIENCE');
    }

    if (!claims.sub || !claims.email) {
      return errorResponse('Firebase token missing required identity claims.', 400);
    }

    const email = claims.email.toLowerCase();
    let user = await env.DB.prepare('SELECT * FROM users WHERE auth_uid = ? OR email = ?')
      .bind(claims.sub, email)
      .first<DbUser>();

    if (!user) {
      const userId = crypto.randomUUID();
      const baseName = (claims.name || email.split('@')[0]).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18) || 'Player';
      const username = `${baseName}_${randomHex(2)}`;
      const createdAt = nowIso();
      const starterCoins = 100;

      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO users (id, auth_uid, email, username, avatar, total_score, role, status, created_at)
           VALUES (?, ?, ?, ?, 'prism-gold', ?, 'player', 'active', ?)`
        ).bind(userId, claims.sub, email, username, starterCoins, createdAt),
        env.DB.prepare(
          `INSERT INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
           VALUES (?, ?, 'starter_bonus', ?, ?, ?)`
        ).bind(crypto.randomUUID(), userId, starterCoins, `starter:${userId}`, createdAt),
      ]);

      user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(userId)
        .first<DbUser>();
    } else if (!user.auth_uid) {
      await env.DB.prepare('UPDATE users SET auth_uid = ? WHERE id = ?')
        .bind(claims.sub, user.id)
        .run();
    }

    if (!user) {
      return errorResponse('Failed to resolve user account.', 500);
    }
    if (user.status === 'suspended') {
      return errorResponse('Your account is suspended.', 403, 'ACCOUNT_SUSPENDED');
    }

    if (!user.client_seed) {
      const seed = randomHex(16);
      await env.DB.prepare('UPDATE users SET client_seed = ? WHERE id = ?').bind(seed, user.id).run();
      user.client_seed = seed;
    }

    const token = await signJwt(
      { sub: user.id, role: user.role, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 },
      getJwtSecret(env)
    );

    return jsonResponse(
      { user: sanitizeUser(user), token },
      200,
      { 'Set-Cookie': buildSessionCookie(token, isProd) }
    );
  }

  if (path === '/api/auth/logout' && request.method === 'POST') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': clearSessionCookie(isProd) }
    );
  }

  if (path === '/api/auth/reset-request' && request.method === 'POST') {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`reset:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return errorResponse('Too many reset requests. Please wait a minute.', 429);
    }

    const body = await request.json().catch(() => null) as { email?: string } | null;
    const email = body?.email?.trim().toLowerCase() || '';
    if (!email) {
      return errorResponse('Email is required.', 400);
    }

    const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string }>();

    if (!user) {
      return jsonResponse({
        ok: true,
        message: 'If an account exists for that email, a reset token has been generated.',
      });
    }

    const rawToken = randomHex(20);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();

    await env.DB.prepare(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
      .bind(crypto.randomUUID(), user.id, tokenHash, expiresAt, nowIso())
      .run();

    return jsonResponse({
      ok: true,
      message: 'Password reset token generated (expires in 15 minutes).',
      ...(isProd ? {} : { resetTokenPreview: rawToken }),
    });
  }

  if (path === '/api/auth/reset-confirm' && request.method === 'POST') {
    const body = await request.json().catch(() => null) as {
      token?: string;
      newPassword?: string;
    } | null;

    const rawToken = body?.token?.trim() || '';
    const newPassword = body?.newPassword || '';

    if (!rawToken || newPassword.length < 8) {
      return errorResponse('Valid token and a password of at least 8 characters are required.', 400);
    }

    const tokenHash = await sha256Hex(rawToken);
    const record = await env.DB.prepare(
      `SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?`
    )
      .bind(tokenHash)
      .first<{ id: string; user_id: string; expires_at: string; used_at: string | null }>();

    if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
      return errorResponse('Invalid or expired reset token.', 400, 'INVALID_TOKEN');
    }

    const newHash = await hashPassword(newPassword);
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(
        newHash,
        record.user_id
      ),
      env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').bind(
        nowIso(),
        record.id
      ),
    ]);

    return jsonResponse({ ok: true, message: 'Password updated. You may now sign in.' });
  }

  if (path === '/api/me' && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;
    if (!auth.user.client_seed) {
      const seed = randomHex(16);
      await env.DB.prepare('UPDATE users SET client_seed = ? WHERE id = ?').bind(seed, auth.user.id).run();
      auth.user.client_seed = seed;
    }
    return jsonResponse({ user: sanitizeUser(auth.user) });
  }

  if (path === '/api/profile/update' && request.method === 'POST') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const body = await request.json().catch(() => null) as {
      username?: string;
      avatar?: string;
    } | null;

    const nextUsername = body?.username?.trim() || auth.user.username;
    const nextAvatar = body?.avatar?.trim() || auth.user.avatar;

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(nextUsername)) {
      return errorResponse('Username must be 3–24 characters (letters, numbers, underscores).', 400);
    }
    if (!ALLOWED_AVATARS.has(nextAvatar)) {
      return errorResponse('Invalid avatar selection.', 400);
    }

    if (nextUsername.toLowerCase() !== auth.user.username.toLowerCase()) {
      const taken = await env.DB.prepare(
        'SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?'
      )
        .bind(nextUsername, auth.user.id)
        .first<{ id: string }>();
      if (taken) {
        return errorResponse('That username is already taken.', 409);
      }
    }

    await env.DB.prepare('UPDATE users SET username = ?, avatar = ? WHERE id = ?')
      .bind(nextUsername, nextAvatar, auth.user.id)
      .run();

    const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(auth.user.id)
      .first<DbUser>();

    return jsonResponse({ user: sanitizeUser(updated!) });
  }

  return null;
}
