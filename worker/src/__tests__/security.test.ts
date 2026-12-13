import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  signJwt,
  timingSafeEqual,
  verifyJwt,
  verifyPassword,
} from '../utils/crypto';
import { checkRateLimit } from '../middleware/rateLimit';

describe('Security & Authentication Primitives', () => {
  it('hashes passwords with PBKDF2-SHA256 and verifies correctly', async () => {
    const hash1 = await hashPassword('SuperSecretPass123!');
    const hash2 = await hashPassword('SuperSecretPass123!');

    // Random salt ensures two hashes of the same password differ
    expect(hash1).not.toBe(hash2);
    expect(await verifyPassword('SuperSecretPass123!', hash1)).toBe(true);
    expect(await verifyPassword('WrongPassword!', hash1)).toBe(false);
  });

  it('signs and verifies HMAC-SHA256 JWTs and rejects tampered or expired tokens', async () => {
    const secret = 'test-secret-key-at-least-32-chars-long';
    const validToken = await signJwt(
      { sub: 'user-123', role: 'player', exp: Math.floor(Date.now() / 1000) + 3600 },
      secret
    );

    const decoded = await verifyJwt(validToken, secret);
    expect(decoded?.sub).toBe('user-123');
    expect(decoded?.role).toBe('player');

    // Tamper payload
    const parts = validToken.split('.');
    const tampered = `${parts[0]}.${parts[1]}x.${parts[2]}`;
    expect(await verifyJwt(tampered, secret)).toBeNull();

    // Wrong secret
    expect(await verifyJwt(validToken, 'different-secret-key-32-chars-long')).toBeNull();

    // Expired token
    const expiredToken = await signJwt(
      { sub: 'user-123', role: 'player', exp: Math.floor(Date.now() / 1000) - 10 },
      secret
    );
    expect(await verifyJwt(expiredToken, secret)).toBeNull();
  });

  it('performs constant-time string comparison', () => {
    expect(timingSafeEqual('abc123', 'abc123')).toBe(true);
    expect(timingSafeEqual('abc123', 'abc124')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });

  it('enforces sliding-window rate limiting', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
