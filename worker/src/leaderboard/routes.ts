import type { Env } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { getDailyPeriodKey, getWeeklyPeriodKey } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

export async function handleLeaderboardRoutes(
  request: Request,
  env: Env,
  path: string,
  url: URL
): Promise<Response | null> {
  const match = path.match(/^\/api\/leaderboard\/(daily|weekly|all-time)$/);
  if (!match || request.method !== 'GET') return null;

  const auth = await authenticateRequest(request, env);
  if ('error' in auth) return auth.error;

  const period = match[1] as 'daily' | 'weekly' | 'all-time';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
  const offset = (page - 1) * limit;

  if (period === 'all-time') {
    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as total FROM users WHERE status = 'active'`
    ).first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT id as user_id, username, avatar, total_score, games_played
       FROM users
       WHERE status = 'active'
       ORDER BY total_score DESC, correct_predictions DESC, created_at ASC
       LIMIT ? OFFSET ?`
    )
      .bind(limit, offset)
      .all<{
        user_id: string;
        username: string;
        avatar: string;
        total_score: number;
        games_played: number;
      }>();

    const entries = (rows.results || []).map((r, idx) => ({
      rank: offset + idx + 1,
      userId: r.user_id,
      username: r.username,
      avatar: r.avatar,
      totalScore: r.total_score,
      gamesPlayed: r.games_played,
    }));

    const rankRow = await env.DB.prepare(
      `SELECT COUNT(*) + 1 as rank FROM users
       WHERE status = 'active' AND total_score > ?`
    )
      .bind(auth.user.total_score)
      .first<{ rank: number }>();

    const total = countRow?.total || 0;
    return jsonResponse({
      entries,
      currentUserRank: {
        rank: rankRow?.rank || 1,
        userId: auth.user.id,
        username: auth.user.username,
        avatar: auth.user.avatar,
        totalScore: auth.user.total_score,
        gamesPlayed: auth.user.games_played,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  const periodKey = period === 'daily' ? getDailyPeriodKey() : getWeeklyPeriodKey();

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) as total
     FROM leaderboard_stats ls
     JOIN users u ON u.id = ls.user_id
     WHERE ls.period_type = ? AND ls.period_key = ? AND u.status = 'active'`
  )
    .bind(period, periodKey)
    .first<{ total: number }>();

  const rows = await env.DB.prepare(
    `SELECT ls.user_id, u.username, u.avatar, ls.total_score, ls.games_played
     FROM leaderboard_stats ls
     JOIN users u ON u.id = ls.user_id
     WHERE ls.period_type = ? AND ls.period_key = ? AND u.status = 'active'
     ORDER BY ls.total_score DESC, ls.games_played DESC
     LIMIT ? OFFSET ?`
  )
    .bind(period, periodKey, limit, offset)
    .all<{
      user_id: string;
      username: string;
      avatar: string;
      total_score: number;
      games_played: number;
    }>();

  const entries = (rows.results || []).map((r, idx) => ({
    rank: offset + idx + 1,
    userId: r.user_id,
    username: r.username,
    avatar: r.avatar,
    totalScore: r.total_score,
    gamesPlayed: r.games_played,
  }));

  const userStat = await env.DB.prepare(
    `SELECT total_score, games_played FROM leaderboard_stats
     WHERE user_id = ? AND period_type = ? AND period_key = ?`
  )
    .bind(auth.user.id, period, periodKey)
    .first<{ total_score: number; games_played: number }>();

  let currentUserRank = null;
  if (userStat) {
    const rankRow = await env.DB.prepare(
      `SELECT COUNT(*) + 1 as rank FROM leaderboard_stats ls
       JOIN users u ON u.id = ls.user_id
       WHERE ls.period_type = ? AND ls.period_key = ? AND u.status = 'active'
       AND ls.total_score > ?`
    )
      .bind(period, periodKey, userStat.total_score)
      .first<{ rank: number }>();

    currentUserRank = {
      rank: rankRow?.rank || 1,
      userId: auth.user.id,
      username: auth.user.username,
      avatar: auth.user.avatar,
      totalScore: userStat.total_score,
      gamesPlayed: userStat.games_played,
    };
  }

  const total = countRow?.total || 0;
  return jsonResponse({
    entries,
    currentUserRank,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
