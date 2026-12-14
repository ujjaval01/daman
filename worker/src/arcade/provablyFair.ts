import type { Env } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';
import { randomHex, sha256Hex } from '../utils/crypto';
import { nowIso } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

interface DbCommitment {
  id: string;
  user_id: string | null;
  game_type: string;
  stake_amount: number;
  server_seed: string;
  client_seed: string;
  nonce: number;
  commitment_hash: string;
  used: number;
  created_at: string;
  revealed_at: string | null;
}

export async function handleProvablyFairRoutes(
  request: Request,
  env: Env,
  path: string
): Promise<Response | null> {
  if (path === '/api/provably-fair/commit' && request.method === 'POST') {
    const rl = checkRateLimit(`pf-commit:${getClientIp(request)}`, 40, 60_000);
    if (!rl.allowed) return errorResponse('Too many commitment requests.', 429);

    // Optional auth: attach user_id if logged in
    const auth = await authenticateRequest(request, env);
    const userId = 'user' in auth ? auth.user.id : null;

    const body = (await request.json().catch(() => null)) as {
      gameType?: string;
      stakeAmount?: number;
      clientSeed?: string;
      nonce?: number;
    } | null;

    const gameType = body?.gameType?.trim() || 'generic';
    const stakeAmount = Math.max(0, Math.round(Number(body?.stakeAmount ?? 10)));
    const clientSeed = body?.clientSeed?.trim() || randomHex(16);
    const nonce = Math.round(Number(body?.nonce ?? Date.now()));

    const serverSeed = randomHex(32); // 64-char hex, kept hidden until reveal
    const commitmentHash = await sha256Hex(`${serverSeed}:${clientSeed}:${nonce}`);
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO provably_fair_commitments (
         id, user_id, game_type, stake_amount, server_seed, client_seed, nonce, commitment_hash, used, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
      .bind(
        crypto.randomUUID(),
        userId,
        gameType,
        stakeAmount,
        serverSeed,
        clientSeed,
        nonce,
        commitmentHash,
        createdAt
      )
      .run();

    return jsonResponse({ commitmentHash, createdAt });
  }

  if (
    (path === '/api/provably-fair/reveal' || path === '/api/arcade/lucky-spin/reveal') &&
    request.method === 'POST'
  ) {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const body = (await request.json().catch(() => null)) as {
      commitmentHash?: string;
    } | null;
    const commitmentHash = body?.commitmentHash?.trim() || '';
    if (!commitmentHash) {
      return errorResponse('commitmentHash is required.', 400);
    }

    const row = await env.DB.prepare(
      `SELECT * FROM provably_fair_commitments WHERE commitment_hash = ? AND used = 0`
    )
      .bind(commitmentHash)
      .first<DbCommitment>();

    if (!row) {
      return errorResponse('Commitment not found or already used.', 404);
    }

    const expectedHash = await sha256Hex(`${row.server_seed}:${row.client_seed}:${row.nonce}`);
    if (expectedHash !== row.commitment_hash) {
      return errorResponse('Commitment verification failed.', 400);
    }

    const revealedAt = nowIso();
    const markRes = await env.DB.prepare(
      `UPDATE provably_fair_commitments SET used = 1, revealed_at = ? WHERE id = ? AND used = 0`
    )
      .bind(revealedAt, row.id)
      .run();

    if (!markRes.meta?.changes) {
      return errorResponse('Commitment already revealed.', 409);
    }

    const salt = randomHex(8);
    const seedHash = await sha256Hex(`${row.server_seed}:${row.client_seed}:${row.nonce}:${salt}`);
    const outcomeIndex = parseInt(seedHash.slice(0, 8), 16);

    return jsonResponse({
      serverSeed: row.server_seed,
      clientSeed: row.client_seed,
      salt,
      nonce: row.nonce,
      commitmentHash: row.commitment_hash,
      outcomeIndex,
      revealedAt,
    });
  }

  return null;
}
