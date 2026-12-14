import type { DbRound, DbUser, Env, GameType } from '../types';
import { requireAdmin, sanitizeUser } from '../middleware/auth';
import { getEngineConfig, serializeRound } from '../rounds/engine';
import { hashPassword, sha256Hex, timingSafeEqual } from '../utils/crypto';
import { getDailyPeriodKey, getWeeklyPeriodKey, nowIso } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

async function logAdminAction(
  db: D1Database,
  adminId: string,
  action: string,
  targetId: string | null,
  details: Record<string, unknown> | null
) {
  const ts = nowIso();
  const lastLog = await db
    .prepare(`SELECT commitment_hash FROM admin_audit_logs ORDER BY created_at DESC LIMIT 1`)
    .first<{ commitment_hash: string | null }>();
  const parentHash = lastLog?.commitment_hash || 'GENESIS';
  const commitmentHash = await sha256Hex(`${ts}:${adminId}:${action}:${parentHash}`);

  await db
    .prepare(
      `INSERT INTO admin_audit_logs (id, admin_id, action, target_id, details, commitment_hash, parent_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      crypto.randomUUID(),
      adminId,
      action,
      targetId,
      details ? JSON.stringify(details) : null,
      commitmentHash,
      parentHash,
      ts
    )
    .run();
}

export async function handleAdminRoutes(
  request: Request,
  env: Env,
  path: string,
  url: URL
): Promise<Response | null> {
  // Secure one-time admin bootstrap endpoint (requires ADMIN_SEED_SECRET)
  if (path === '/api/admin/seed' && request.method === 'POST') {
    const provided = request.headers.get('X-Admin-Seed-Secret') || '';
    const expected = env.ADMIN_SEED_SECRET || '';
    if (!expected || !timingSafeEqual(provided, expected)) {
      return errorResponse('Forbidden', 403);
    }

    const body = await request.json().catch(() => null) as {
      email?: string;
      username?: string;
      password?: string;
    } | null;

    const email = body?.email?.trim().toLowerCase() || '';
    const username = body?.username?.trim() || 'AurexAdmin';
    const password = body?.password || '';

    if (!email || password.length < 10) {
      return errorResponse('Valid email and password (min 10 chars) required.', 400);
    }

    const existingAdmin = await env.DB.prepare(
      `SELECT id FROM users WHERE role = 'admin' LIMIT 1`
    ).first<{ id: string }>();

    if (existingAdmin) {
      return errorResponse('An admin account already exists.', 409);
    }

    const adminId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    await env.DB.prepare(
      `INSERT INTO users (id, email, password_hash, username, avatar, total_score, role, status, created_at)
       VALUES (?, ?, ?, ?, 'obsidian-star', 0, 'admin', 'active', ?)`
    )
      .bind(adminId, email, passwordHash, username, nowIso())
      .run();

    await logAdminAction(env.DB, adminId, 'ADMIN_BOOTSTRAP', adminId, { email });
    return jsonResponse({ ok: true, adminId }, 201);
  }

  if (!path.startsWith('/api/admin/')) return null;

  const auth = await requireAdmin(request, env);
  if ('error' in auth) return auth.error;
  const admin = auth.user;

  if (path === '/api/admin/overview' && request.method === 'GET') {
    const [userStats, gameStats, cfg, qaRow, activityRows] = await Promise.all([
      env.DB.prepare(
        `SELECT COUNT(*) as total_users,
                SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_users,
                COALESCE(SUM(games_played), 0) as total_games,
                COALESCE(SUM(correct_predictions), 0) as total_correct
         FROM users`
      ).first<{
        total_users: number;
        active_users: number;
        total_games: number;
        total_correct: number;
      }>(),
      env.DB.prepare(`SELECT COUNT(*) as total_rounds FROM game_rounds WHERE status = 'finalized'`).first<{
        total_rounds: number;
      }>(),
      getEngineConfig(env.DB),
      env.DB.prepare(`SELECT value FROM app_config WHERE key = 'qa_outcome_mode'`).first<{ value: string }>(),
      env.DB.prepare(
        `SELECT substr(created_at, 1, 10) as date,
                COUNT(*) as games,
                SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct
         FROM game_selections
         GROUP BY substr(created_at, 1, 10)
         ORDER BY date DESC
         LIMIT 7`
      ).all<{ date: string; games: number; correct: number }>(),
    ]);

    const totalGames = userStats?.total_games || 0;
    const totalCorrect = userStats?.total_correct || 0;

    return jsonResponse({
      overview: {
        totalUsers: userStats?.total_users || 0,
        activeUsers: userStats?.active_users || 0,
        totalGamesPlayed: totalGames,
        totalCorrectPredictions: totalCorrect,
        totalFinalizedRounds: gameStats?.total_rounds || 0,
        accuracyRate: totalGames > 0 ? Math.round((totalCorrect / totalGames) * 100) : 0,
        maintenanceMode: cfg.maintenanceMode,
        roundsPaused: cfg.roundsPaused,
        dailyRewardPoints: cfg.dailyRewardPoints,
        rewardPointsPerWin: cfg.rewardPointsPerWin,
        roundDurationSec: cfg.roundDurationSec,
        selectionWindowSec: cfg.selectionWindowSec,
        qaOutcomeMode: (qaRow?.value as 'fair' | 'force_win' | 'force_lose') || 'fair',
        recentActivity: (activityRows.results || []).reverse(),
      },
    });
  }

  if (path === '/api/admin/users' && request.method === 'GET') {
    const search = url.searchParams.get('search')?.trim() || '';
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
    const offset = (page - 1) * limit;

    const where = search ? `WHERE u.username LIKE ? OR u.email LIKE ?` : '';
    const binds = search ? [`%${search}%`, `%${search}%`] : [];

    const countRow = await env.DB.prepare(`SELECT COUNT(*) as total FROM users u ${where}`)
      .bind(...binds)
      .first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT u.*, MAX(gs.created_at) as last_played_at
       FROM users u
       LEFT JOIN game_selections gs ON gs.user_id = u.id
       ${where}
       GROUP BY u.id
       ORDER BY u.created_at DESC LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, offset)
      .all<DbUser & { last_played_at: string | null }>();

    const total = countRow?.total || 0;
    return jsonResponse({
      users: (rows.results || []).map((u) => ({
        ...sanitizeUser(u),
        email: u.email,
        losses: Math.max(0, u.games_played - u.correct_predictions),
        lastPlayedAt: u.last_played_at || null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  if (path === '/api/admin/activity' && request.method === 'GET') {
    const gameType = url.searchParams.get('gameType') as GameType | null;
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '25', 10) || 25));
    const offset = (page - 1) * limit;

    const cutoff = new Date(Date.now() - 15 * 60_000).toISOString();
    const activeRow = await env.DB.prepare(
      `SELECT COUNT(DISTINCT user_id) as active_count FROM game_selections WHERE created_at >= ?`
    )
      .bind(cutoff)
      .first<{ active_count: number }>();

    const where = gameType ? 'WHERE gr.game_type = ?' : '';
    const binds = gameType ? [gameType] : [];

    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as total FROM game_selections gs
       JOIN game_rounds gr ON gr.id = gs.round_id ${where}`
    )
      .bind(...binds)
      .first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT gs.id, gs.user_id, u.username, u.email, gs.round_id,
              gr.game_type, gr.status as round_status, gs.selected_option,
              gs.awarded_points, gs.is_correct, gr.result_number, gs.created_at
       FROM game_selections gs
       JOIN users u ON u.id = gs.user_id
       JOIN game_rounds gr ON gr.id = gs.round_id
       ${where}
       ORDER BY gs.created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, offset)
      .all<{
        id: string;
        user_id: string;
        username: string;
        email: string;
        round_id: string;
        game_type: GameType;
        round_status: string;
        selected_option: string;
        awarded_points: number;
        is_correct: number | null;
        result_number: number | null;
        created_at: string;
      }>();

    const total = countRow?.total || 0;
    return jsonResponse({
      activePlayersLast15m: activeRow?.active_count || 0,
      items: (rows.results || []).map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        email: r.email,
        roundId: r.round_id,
        gameType: r.game_type,
        roundStatus: r.round_status,
        selectedOption: r.selected_option,
        awardedPoints: r.awarded_points,
        isCorrect: r.is_correct === null ? null : r.is_correct === 1,
        resultNumber: r.result_number,
        createdAt: r.created_at,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  if (path === '/api/admin/users/status' && request.method === 'POST') {
    const body = await request.json().catch(() => null) as {
      userId?: string;
      status?: 'active' | 'suspended';
    } | null;

    const userId = body?.userId || '';
    const status = body?.status;

    if (!userId || (status !== 'active' && status !== 'suspended')) {
      return errorResponse('Valid userId and status (active | suspended) required.', 400);
    }
    if (userId === admin.id) {
      return errorResponse('You cannot suspend your own admin account.', 400);
    }

    await env.DB.prepare('UPDATE users SET status = ? WHERE id = ?').bind(status, userId).run();
    const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
      .bind(userId)
      .first<DbUser>();

    if (!updated) return errorResponse('User not found.', 404);

    await logAdminAction(env.DB, admin.id, `USER_STATUS_${status.toUpperCase()}`, userId, {
      username: updated.username,
    });

    return jsonResponse({ user: { ...sanitizeUser(updated), email: updated.email } });
  }

  if (path === '/api/admin/rounds' && request.method === 'GET') {
    const gameType = url.searchParams.get('gameType') as GameType | null;
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
    const offset = (page - 1) * limit;

    const where = gameType ? 'WHERE game_type = ?' : '';
    const binds = gameType ? [gameType] : [];

    const countRow = await env.DB.prepare(`SELECT COUNT(*) as total FROM game_rounds ${where}`)
      .bind(...binds)
      .first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT * FROM game_rounds ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, offset)
      .all<DbRound>();

    const total = countRow?.total || 0;
    return jsonResponse({
      rounds: (rows.results || []).map(serializeRound),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  if (path === '/api/admin/rounds/pause' && request.method === 'POST') {
    const ts = nowIso();
    await env.DB.batch([
      env.DB.prepare(`UPDATE app_config SET value = 'true', updated_at = ? WHERE key = 'rounds_paused'`).bind(ts),
      env.DB.prepare(`UPDATE game_rounds SET status = 'paused' WHERE status = 'open'`),
    ]);
    await logAdminAction(env.DB, admin.id, 'ROUNDS_PAUSED', null, null);
    return jsonResponse({ paused: true });
  }

  if (path === '/api/admin/rounds/resume' && request.method === 'POST') {
    const ts = nowIso();
    await env.DB.batch([
      env.DB.prepare(`UPDATE app_config SET value = 'false', updated_at = ? WHERE key = 'rounds_paused'`).bind(ts),
      env.DB.prepare(`UPDATE game_rounds SET status = 'open' WHERE status = 'paused'`),
    ]);
    await logAdminAction(env.DB, admin.id, 'ROUNDS_RESUMED', null, null);
    return jsonResponse({ paused: false });
  }

  if (path === '/api/admin/config/update' && request.method === 'POST') {
    const body = await request.json().catch(() => null) as {
      maintenanceMode?: boolean;
      dailyRewardPoints?: number;
      rewardPointsPerWin?: number;
      roundDurationSec?: number;
      selectionWindowSec?: number;
    } | null;

    if (!body) return errorResponse('Invalid config payload.', 400);

    const ts = nowIso();
    const updates: Array<[string, string]> = [];

    if (typeof body.maintenanceMode === 'boolean') {
      updates.push(['maintenance_mode', String(body.maintenanceMode)]);
    }
    if (typeof body.dailyRewardPoints === 'number' && body.dailyRewardPoints >= 1 && body.dailyRewardPoints <= 1000) {
      updates.push(['daily_reward_points', String(Math.floor(body.dailyRewardPoints))]);
    }
    if (typeof body.rewardPointsPerWin === 'number' && body.rewardPointsPerWin >= 1 && body.rewardPointsPerWin <= 500) {
      updates.push(['reward_points_per_win', String(Math.floor(body.rewardPointsPerWin))]);
    }
    if (typeof body.roundDurationSec === 'number' && body.roundDurationSec >= 20 && body.roundDurationSec <= 600) {
      updates.push(['round_duration_sec', String(Math.floor(body.roundDurationSec))]);
    }
    if (typeof body.selectionWindowSec === 'number' && body.selectionWindowSec >= 10 && body.selectionWindowSec <= 580) {
      updates.push(['selection_window_sec', String(Math.floor(body.selectionWindowSec))]);
    }

    if (updates.length === 0) {
      return errorResponse('No valid configuration fields provided.', 400);
    }

    const verRow = await env.DB.prepare(`SELECT COALESCE(MAX(version), 0) as max_ver FROM config_versions`).first<{
      max_ver: number;
    }>();
    const nextVersion = (verRow?.max_ver || 0) + 1;

    await env.DB.batch([
      ...updates.map(([k, v]) =>
        env.DB.prepare(
          `INSERT INTO app_config (key, value, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
        ).bind(k, v, ts)
      ),
      env.DB.prepare(
        `INSERT INTO config_versions (id, version, config_json, changed_by, change_reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(
        crypto.randomUUID(),
        nextVersion,
        JSON.stringify(body),
        admin.id,
        (body as { changeReason?: string }).changeReason || 'Admin console update',
        ts
      ),
    ]);

    await logAdminAction(env.DB, admin.id, 'CONFIG_UPDATED', null, { ...body, version: nextVersion });
    return jsonResponse({ ok: true, version: nextVersion });
  }

  if (path === '/api/admin/config/versions' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT cv.*, u.username as changed_by_username
       FROM config_versions cv
       LEFT JOIN users u ON u.id = cv.changed_by
       ORDER BY cv.version DESC LIMIT 30`
    ).all<{
      id: string;
      version: number;
      config_json: string;
      changed_by: string;
      changed_by_username: string | null;
      change_reason: string | null;
      created_at: string;
    }>();

    return jsonResponse({
      versions: (rows.results || []).map((v) => ({
        id: v.id,
        version: v.version,
        config: JSON.parse(v.config_json),
        changedBy: v.changed_by_username || v.changed_by,
        changeReason: v.change_reason,
        createdAt: v.created_at,
      })),
    });
  }

  if (path === '/api/admin/audit-logs' && request.method === 'GET') {
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '25', 10) || 25));
    const offset = (page - 1) * limit;

    const countRow = await env.DB.prepare('SELECT COUNT(*) as total FROM admin_audit_logs').first<{
      total: number;
    }>();

    const rows = await env.DB.prepare(
      `SELECT l.*, u.username as admin_username
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(limit, offset)
      .all<{
        id: string;
        admin_id: string;
        admin_username: string | null;
        action: string;
        target_id: string | null;
        details: string | null;
        created_at: string;
      }>();

    const total = countRow?.total || 0;
    return jsonResponse({
      logs: (rows.results || []).map((r) => ({
        id: r.id,
        adminId: r.admin_id,
        adminUsername: r.admin_username || 'Admin',
        action: r.action,
        targetId: r.target_id,
        details: r.details,
        createdAt: r.created_at,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  // QA Tool: Adjust test user AC balance (logged to score_ledger & audit_logs)
  if (path === '/api/admin/users/adjust-coins' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      userId?: string;
      delta?: number;
    } | null;
    const userId = body?.userId || '';
    const delta = Math.round(Number(body?.delta || 0));
    if (!userId || !Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 100_000) {
      return errorResponse('Valid userId and non-zero delta required.', 400);
    }

    const target = await env.DB.prepare('SELECT id, total_score, username FROM users WHERE id = ?')
      .bind(userId)
      .first<{ id: string; total_score: number; username: string }>();
    if (!target) return errorResponse('User not found.', 404);

    const nextScore = Math.max(0, target.total_score + delta);
    const ts = nowIso();
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET total_score = ? WHERE id = ?').bind(nextScore, userId),
      env.DB.prepare(
        `INSERT INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
         VALUES (?, ?, 'admin_adjustment', ?, ?, ?)`
      ).bind(crypto.randomUUID(), userId, delta, `adj:${userId}:${Date.now()}:${Math.random()}`, ts),
    ]);

    await logAdminAction(env.DB, admin.id, 'ADMIN_COIN_ADJUST', userId, {
      username: target.username,
      delta,
      newBalance: nextScore,
    });
    return jsonResponse({ ok: true, newBalance: nextScore });
  }

  // QA Tool: Set explicit QA Outcome Mode ('fair' | 'force_win' | 'force_lose')
  if (path === '/api/admin/qa/outcome-mode' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as { mode?: string } | null;
    const mode = body?.mode;
    if (mode !== 'fair' && mode !== 'force_win' && mode !== 'force_lose') {
      return errorResponse('Mode must be fair, force_win, or force_lose.', 400);
    }

    await env.DB.prepare(
      `INSERT INTO app_config (key, value, updated_at) VALUES ('qa_outcome_mode', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
      .bind(mode, nowIso())
      .run();

    await logAdminAction(env.DB, admin.id, 'QA_OUTCOME_MODE', null, { mode });
    return jsonResponse({ ok: true, mode });
  }

  // QA Tool: Seed 15 sample players & leaderboard entries for UI/pagination testing
  if (path === '/api/admin/qa/seed-users' && request.method === 'POST') {
    const avatars = ['prism-gold', 'crimson-ace', 'emerald-pulse', 'violet-nova', 'cyber-cyan'];
    const names = [
      'Aarav_QA', 'Vihaan_QA', 'Aditya_QA', 'Kabir_QA', 'Rohan_QA',
      'Ananya_QA', 'Diya_QA', 'Ishaan_QA', 'Karan_QA', 'Meera_QA',
      'Nikhil_QA', 'Priya_QA', 'Samar_QA', 'Tanvi_QA', 'Zoya_QA',
    ];
    const ts = nowIso();
    const dailyKey = getDailyPeriodKey();
    const weeklyKey = getWeeklyPeriodKey();
    const stmts: D1PreparedStatement[] = [];

    for (let i = 0; i < names.length; i++) {
      const uid = `qa-user-${i + 1}`;
      const score = 120 + (15 - i) * 45;
      const games = 10 + i * 2;
      const wins = Math.max(2, Math.floor(games * 0.55));
      stmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO users (id, email, username, avatar, total_score, games_played, correct_predictions, streak, role, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'player', 'active', ?)`
        ).bind(
          uid,
          `qa${i + 1}@demo.local`,
          names[i],
          avatars[i % avatars.length],
          score,
          games,
          wins,
          i % 5,
          ts
        )
      );
      for (const [pt, pk] of [
        ['daily', dailyKey],
        ['weekly', weeklyKey],
        ['all-time', 'all'],
      ] as const) {
        stmts.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO leaderboard_stats (id, user_id, period_type, period_key, total_score, games_played, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).bind(`qa-lb-${uid}-${pt}`, uid, pt, pk, score, games, ts)
        );
      }
    }

    await env.DB.batch(stmts);
    await logAdminAction(env.DB, admin.id, 'QA_SEED_USERS', null, { count: names.length });
    return jsonResponse({ ok: true, seeded: names.length });
  }

  // QA Tool: Remove seeded QA test players
  if (path === '/api/admin/qa/clear-users' && request.method === 'POST') {
    await env.DB.prepare(`DELETE FROM users WHERE id LIKE 'qa-user-%'`).run();
    await logAdminAction(env.DB, admin.id, 'QA_CLEAR_USERS', null, null);
    return jsonResponse({ ok: true });
  }

  return null;
}
