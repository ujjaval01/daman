import type { Env } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';
import { getEngineConfig } from '../rounds/engine';
import { getDailyPeriodKey, nowIso } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

export async function handleRewardRoutes(
  request: Request,
  env: Env,
  path: string
): Promise<Response | null> {
  if (path === '/api/rewards/history' && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const cfg = await getEngineConfig(env.DB);
    const today = getDailyPeriodKey();

    const todayClaim = await env.DB.prepare(
      'SELECT id FROM daily_rewards WHERE user_id = ? AND reward_date = ?'
    )
      .bind(auth.user.id, today)
      .first<{ id: string }>();

    const claims = await env.DB.prepare(
      `SELECT id, reward_date, points_awarded, created_at
       FROM daily_rewards
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`
    )
      .bind(auth.user.id)
      .all<{ id: string; reward_date: string; points_awarded: number; created_at: string }>();

    const nextReset = new Date();
    nextReset.setUTCHours(24, 0, 0, 0);

    return jsonResponse({
      claimedToday: Boolean(todayClaim),
      dailyRewardPoints: cfg.dailyRewardPoints,
      nextResetAt: nextReset.toISOString(),
      claims: (claims.results || []).map((c) => ({
        id: c.id,
        rewardDate: c.reward_date,
        pointsAwarded: c.points_awarded,
        createdAt: c.created_at,
      })),
    });
  }

  if (path === '/api/rewards/claim' && request.method === 'POST') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const ip = getClientIp(request);
    const rl = checkRateLimit(`reward:${auth.user.id}:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return errorResponse('Too many claim attempts. Please wait.', 429);
    }

    const cfg = await getEngineConfig(env.DB);
    const today = getDailyPeriodKey();
    const existing = await env.DB.prepare(
      'SELECT id FROM daily_rewards WHERE user_id = ? AND reward_date = ?'
    )
      .bind(auth.user.id, today)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse('Daily reward already claimed today.', 409, 'ALREADY_CLAIMED');
    }

    const claimId = crypto.randomUUID();
    const createdAt = nowIso();
    const points = cfg.dailyRewardPoints;

    try {
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO daily_rewards (id, user_id, reward_date, points_awarded, created_at)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(claimId, auth.user.id, today, points, createdAt),
        env.DB.prepare('UPDATE users SET total_score = total_score + ? WHERE id = ?').bind(
          points,
          auth.user.id
        ),
        env.DB.prepare(
          `INSERT INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
           VALUES (?, ?, 'daily_reward', ?, ?, ?)`
        ).bind(crypto.randomUUID(), auth.user.id, points, `daily:${auth.user.id}:${today}`, createdAt),
      ]);
    } catch {
      return errorResponse('Daily reward already claimed today.', 409, 'ALREADY_CLAIMED');
    }

    const updatedUser = await env.DB.prepare('SELECT total_score FROM users WHERE id = ?')
      .bind(auth.user.id)
      .first<{ total_score: number }>();

    return jsonResponse({
      claim: {
        id: claimId,
        rewardDate: today,
        pointsAwarded: points,
        createdAt,
      },
      newBalance: updatedUser?.total_score ?? auth.user.total_score + points,
      message: `+${points} free Aurex Coins added!`,
    });
  }

  return null;
}
