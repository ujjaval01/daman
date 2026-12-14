import type { Env } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';
import { secureRandomInt } from '../utils/crypto';
import { getDailyPeriodKey, getWeeklyPeriodKey, nowIso } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

const SPIN_SEGMENTS = [
  { id: 'seg-1', label: '10 AC', points: 10 },
  { id: 'seg-2', label: '25 AC', points: 25 },
  { id: 'seg-3', label: '5 AC', points: 5 },
  { id: 'seg-4', label: '50 AC', points: 50 },
  { id: 'seg-5', label: '15 AC', points: 15 },
  { id: 'seg-6', label: '20 AC', points: 20 },
  { id: 'seg-7', label: '30 AC', points: 30 },
  { id: 'seg-8', label: 'Try Again', points: 0 },
];

const SCRATCH_PRIZES = [
  { symbol: '💎', prizeLabel: 'Diamond Match (+30 AC)', points: 30 },
  { symbol: '🌟', prizeLabel: 'Star Match (+20 AC)', points: 20 },
  { symbol: '🪙', prizeLabel: 'Coin Match (+10 AC)', points: 10 },
  { symbol: '🍀', prizeLabel: 'Lucky Clover (+15 AC)', points: 15 },
];

const DAILY_SPIN_LIMIT = 3;
const DAILY_SCRATCH_LIMIT = 3;
const DAILY_SKILL_REWARD_CAP = 10;

async function awardArcadePoints(
  db: D1Database,
  userId: string,
  playId: string,
  gameType: string,
  points: number,
  incrementGameStats = false
): Promise<number> {
  const ts = nowIso();
  const dailyKey = getDailyPeriodKey();
  const weeklyKey = getWeeklyPeriodKey();
  const stmts: D1PreparedStatement[] = [];

  if (points > 0) {
    stmts.push(
      db
        .prepare(
          incrementGameStats
            ? `UPDATE users SET total_score = total_score + ?, games_played = games_played + 1, correct_predictions = correct_predictions + 1 WHERE id = ?`
            : `UPDATE users SET total_score = total_score + ? WHERE id = ?`
        )
        .bind(points, userId)
    );
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
           VALUES (?, ?, 'round_win', ?, ?, ?)`
        )
        .bind(crypto.randomUUID(), userId, points, `arcade:${gameType}:${playId}`, ts)
    );
    for (const [periodType, periodKey] of [
      ['daily', dailyKey],
      ['weekly', weeklyKey],
      ['all-time', 'all'],
    ] as const) {
      stmts.push(
        db
          .prepare(
            `INSERT INTO leaderboard_stats (id, user_id, period_type, period_key, total_score, games_played, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT(user_id, period_type, period_key) DO UPDATE SET
               total_score = total_score + excluded.total_score,
               games_played = games_played + 1,
               updated_at = excluded.updated_at`
          )
          .bind(crypto.randomUUID(), userId, periodType, periodKey, points, ts)
      );
    }
  } else if (incrementGameStats) {
    stmts.push(
      db.prepare(`UPDATE users SET games_played = games_played + 1 WHERE id = ?`).bind(userId)
    );
  }

  if (stmts.length > 0) {
    await db.batch(stmts);
  }

  const row = await db
    .prepare('SELECT total_score FROM users WHERE id = ?')
    .bind(userId)
    .first<{ total_score: number }>();
  return row?.total_score ?? 0;
}

export async function handleArcadeRoutes(
  request: Request,
  env: Env,
  path: string
): Promise<Response | null> {
  if (!path.startsWith('/api/arcade/')) return null;

  const auth = await authenticateRequest(request, env);
  if ('error' in auth) return auth.error;
  const user = auth.user;
  const today = getDailyPeriodKey();

  // 1. LUCKY SPIN
  if (path === '/api/arcade/lucky-spin/status' && request.method === 'GET') {
    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as used FROM arcade_plays WHERE user_id = ? AND game_type = 'lucky-spin' AND play_date = ?`
    )
      .bind(user.id, today)
      .first<{ used: number }>();

    const rows = await env.DB.prepare(
      `SELECT id, outcome, points_awarded, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'lucky-spin'
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{ id: string; outcome: string; points_awarded: number; created_at: string }>();

    const used = countRow?.used || 0;
    return jsonResponse({
      spinsUsedToday: used,
      dailyLimit: DAILY_SPIN_LIMIT,
      spinsRemaining: Math.max(0, DAILY_SPIN_LIMIT - used),
      history: (rows.results || []).map((r) => ({
        id: r.id,
        label: r.outcome,
        pointsAwarded: r.points_awarded,
        createdAt: r.created_at,
      })),
    });
  }

  if (path === '/api/arcade/lucky-spin/spin' && request.method === 'POST') {
    const rl = checkRateLimit(`spin:${user.id}:${getClientIp(request)}`, 10, 60_000);
    if (!rl.allowed) return errorResponse('Too many spin requests.', 429);

    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as used FROM arcade_plays WHERE user_id = ? AND game_type = 'lucky-spin' AND play_date = ?`
    )
      .bind(user.id, today)
      .first<{ used: number }>();
    const used = countRow?.used || 0;
    if (used >= DAILY_SPIN_LIMIT) {
      return errorResponse('Daily free spin limit reached. Come back tomorrow!', 400, 'LIMIT_REACHED');
    }

    const index = secureRandomInt(SPIN_SEGMENTS.length);
    const segment = SPIN_SEGMENTS[index];
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'lucky-spin', ?, ?, ?, ?, ?)`
    )
      .bind(playId, user.id, today, segment.label, segment.points, index, createdAt)
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'lucky-spin', segment.points);
    return jsonResponse({
      index,
      segment,
      record: {
        id: playId,
        label: segment.label,
        pointsAwarded: segment.points,
        createdAt,
      },
      spinsRemaining: Math.max(0, DAILY_SPIN_LIMIT - (used + 1)),
      newBalance,
    });
  }

  // 2. SCRATCH CARD
  if (path === '/api/arcade/scratch-card/status' && request.method === 'GET') {
    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as used FROM arcade_plays WHERE user_id = ? AND game_type = 'scratch-card' AND play_date = ?`
    )
      .bind(user.id, today)
      .first<{ used: number }>();

    const rows = await env.DB.prepare(
      `SELECT id, outcome, points_awarded, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'scratch-card'
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{ id: string; outcome: string; points_awarded: number; created_at: string }>();

    const used = countRow?.used || 0;
    return jsonResponse({
      cardsUsedToday: used,
      dailyLimit: DAILY_SCRATCH_LIMIT,
      cardsRemaining: Math.max(0, DAILY_SCRATCH_LIMIT - used),
      history: (rows.results || []).map((r) => {
        const parsed = JSON.parse(r.outcome) as { symbol: string; prizeLabel: string };
        return {
          id: r.id,
          symbol: parsed.symbol,
          prizeLabel: parsed.prizeLabel,
          pointsAwarded: r.points_awarded,
          createdAt: r.created_at,
        };
      }),
    });
  }

  if (path === '/api/arcade/scratch-card/reveal' && request.method === 'POST') {
    const rl = checkRateLimit(`scratch:${user.id}:${getClientIp(request)}`, 10, 60_000);
    if (!rl.allowed) return errorResponse('Too many requests.', 429);

    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as used FROM arcade_plays WHERE user_id = ? AND game_type = 'scratch-card' AND play_date = ?`
    )
      .bind(user.id, today)
      .first<{ used: number }>();
    const used = countRow?.used || 0;
    if (used >= DAILY_SCRATCH_LIMIT) {
      return errorResponse('Daily free scratch card limit reached!', 400, 'LIMIT_REACHED');
    }

    const picked = SCRATCH_PRIZES[secureRandomInt(SCRATCH_PRIZES.length)];
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, created_at)
       VALUES (?, ?, 'scratch-card', ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ symbol: picked.symbol, prizeLabel: picked.prizeLabel }),
        picked.points,
        createdAt
      )
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'scratch-card', picked.points);
    return jsonResponse({
      record: {
        id: playId,
        symbol: picked.symbol,
        prizeLabel: picked.prizeLabel,
        pointsAwarded: picked.points,
        createdAt,
      },
      cardsRemaining: Math.max(0, DAILY_SCRATCH_LIMIT - (used + 1)),
      newBalance,
    });
  }

  // 3. FREE LUCKY DRAW
  if (path === '/api/arcade/lucky-draw/current' && request.method === 'GET') {
    const now = new Date();
    const drawId = `DRW-${now.toISOString().slice(0, 13).replace(/[-:T]/g, '')}`;
    const endsAt = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() + 1, 0, 0)
    ).toISOString();

    const userEntry = await env.DB.prepare(
      `SELECT id, draw_id, ticket_number, status, points_awarded, created_at
       FROM lucky_draw_entries WHERE draw_id = ? AND user_id = ?`
    )
      .bind(drawId, user.id)
      .first<{
        id: string;
        draw_id: string;
        ticket_number: string;
        status: string;
        points_awarded: number;
        created_at: string;
      }>();

    const history = await env.DB.prepare(
      `SELECT id, draw_id, ticket_number, status, points_awarded, created_at
       FROM lucky_draw_entries WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{
        id: string;
        draw_id: string;
        ticket_number: string;
        status: string;
        points_awarded: number;
        created_at: string;
      }>();

    return jsonResponse({
      draw: {
        drawId,
        endsAt,
        status: 'open',
        winningTicket: null,
        rewardLabel: '100 AC Hourly Free Pool',
      },
      userEntry: userEntry
        ? {
            id: userEntry.id,
            drawId: userEntry.draw_id,
            ticketNumber: userEntry.ticket_number,
            status: userEntry.status,
            pointsAwarded: userEntry.points_awarded,
            createdAt: userEntry.created_at,
          }
        : null,
      history: (history.results || []).map((h) => ({
        id: h.id,
        drawId: h.draw_id,
        ticketNumber: h.ticket_number,
        status: h.status,
        pointsAwarded: h.points_awarded,
        createdAt: h.created_at,
      })),
    });
  }

  if (path === '/api/arcade/lucky-draw/join' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as { ticketNumber?: string } | null;
    const ticketNumber = body?.ticketNumber?.trim() || '';
    if (!/^TK-[0-9]{4}$/.test(ticketNumber)) {
      return errorResponse('Invalid ticket number format.', 400);
    }

    const now = new Date();
    const drawId = `DRW-${now.toISOString().slice(0, 13).replace(/[-:T]/g, '')}`;
    const entryId = crypto.randomUUID();
    const createdAt = nowIso();

    try {
      await env.DB.prepare(
        `INSERT INTO lucky_draw_entries (id, draw_id, user_id, ticket_number, status, points_awarded, created_at)
         VALUES (?, ?, ?, ?, 'joined', 0, ?)`
      )
        .bind(entryId, drawId, user.id, ticketNumber, createdAt)
        .run();
    } catch {
      return errorResponse('You have already joined this draw.', 409);
    }

    return jsonResponse({
      entry: {
        id: entryId,
        drawId,
        ticketNumber,
        status: 'joined',
        pointsAwarded: 0,
        createdAt,
      },
    });
  }

  // 4. DICE PREDICTION
  if (path === '/api/arcade/dice/history' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, outcome, points_awarded, metric_value, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'dice'
       ORDER BY created_at DESC LIMIT 15`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        points_awarded: number;
        metric_value: number;
        created_at: string;
      }>();

    return jsonResponse({
      history: (rows.results || []).map((r) => {
        const parsed = JSON.parse(r.outcome) as {
          selectedParity: 'odd' | 'even' | null;
          selectedRange: 'low' | 'high' | null;
          matched: boolean;
        };
        return {
          id: r.id,
          rolledFace: r.metric_value,
          selectedParity: parsed.selectedParity,
          selectedRange: parsed.selectedRange,
          matched: parsed.matched,
          pointsAwarded: r.points_awarded,
          createdAt: r.created_at,
        };
      }),
    });
  }

  if (path === '/api/arcade/dice/roll' && request.method === 'POST') {
    const rl = checkRateLimit(`dice:${user.id}:${getClientIp(request)}`, 20, 60_000);
    if (!rl.allowed) return errorResponse('Too many rolls. Slow down a bit.', 429);

    const body = (await request.json().catch(() => null)) as {
      parity?: 'odd' | 'even' | null;
      range?: 'low' | 'high' | null;
    } | null;

    const parity = body?.parity || null;
    const range = body?.range || null;
    if (!parity && !range) {
      return errorResponse('Select Odd/Even or Low/High before rolling.', 400);
    }

    const rolledFace = secureRandomInt(6) + 1;
    const isOdd = rolledFace % 2 === 1;
    const isHigh = rolledFace >= 4;
    const parityOk = parity ? (parity === 'odd' ? isOdd : !isOdd) : true;
    const rangeOk = range ? (range === 'high' ? isHigh : !isHigh) : true;
    const matched = parityOk && rangeOk;

    const pointsAwarded = matched ? (parity && range ? 15 : 10) : 0;
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'dice', ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ selectedParity: parity, selectedRange: range, matched }),
        pointsAwarded,
        rolledFace,
        createdAt
      )
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'dice', pointsAwarded, true);

    return jsonResponse({
      record: {
        id: playId,
        rolledFace,
        selectedParity: parity,
        selectedRange: range,
        matched,
        pointsAwarded,
        createdAt,
      },
      newBalance,
    });
  }

  // 5. REACTION CHALLENGE
  if (path === '/api/arcade/reaction/history' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, outcome, points_awarded, metric_value, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'reaction'
       ORDER BY created_at DESC LIMIT 15`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        points_awarded: number;
        metric_value: number;
        created_at: string;
      }>();

    const bestRow = await env.DB.prepare(
      `SELECT MIN(metric_value) as best_ms, AVG(metric_value) as avg_ms
       FROM arcade_plays WHERE user_id = ? AND game_type = 'reaction'`
    )
      .bind(user.id)
      .first<{ best_ms: number | null; avg_ms: number | null }>();

    return jsonResponse({
      bestMs: bestRow?.best_ms ?? null,
      avgMs: bestRow?.avg_ms ? Math.round(bestRow.avg_ms) : null,
      attempts: (rows.results || []).map((r) => ({
        id: r.id,
        reactionMs: r.metric_value,
        rating: r.outcome,
        pointsAwarded: r.points_awarded,
        createdAt: r.created_at,
      })),
    });
  }

  if (path === '/api/arcade/reaction/submit' && request.method === 'POST') {
    const rl = checkRateLimit(`react:${user.id}:${getClientIp(request)}`, 25, 60_000);
    if (!rl.allowed) return errorResponse('Too many attempts.', 429);

    const body = (await request.json().catch(() => null)) as { reactionMs?: number } | null;
    const reactionMs = Math.round(Number(body?.reactionMs || 0));
    if (reactionMs < 60 || reactionMs > 10_000) {
      return errorResponse('Invalid reaction time.', 400);
    }

    const rating =
      reactionMs < 220
        ? 'Lightning'
        : reactionMs < 320
        ? 'Fast'
        : reactionMs < 450
        ? 'Steady'
        : 'Warmup';

    const rewardCountRow = await env.DB.prepare(
      `SELECT COUNT(*) as cnt FROM arcade_plays
       WHERE user_id = ? AND game_type = 'reaction' AND play_date = ? AND points_awarded > 0`
    )
      .bind(user.id, today)
      .first<{ cnt: number }>();

    const canReward = (rewardCountRow?.cnt || 0) < DAILY_SKILL_REWARD_CAP;
    const pointsAwarded = canReward && reactionMs < 450 ? 5 : 0;
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'reaction', ?, ?, ?, ?, ?)`
    )
      .bind(playId, user.id, today, rating, pointsAwarded, reactionMs, createdAt)
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'reaction', pointsAwarded);
    return jsonResponse({
      attempt: {
        id: playId,
        reactionMs,
        rating,
        pointsAwarded,
        createdAt,
      },
      newBalance,
    });
  }

  // 6. MEMORY MATCH
  if (path === '/api/arcade/memory-match/history' && request.method === 'GET') {
    const bestRow = await env.DB.prepare(
      `SELECT MIN(metric_value) as best_moves FROM arcade_plays
       WHERE user_id = ? AND game_type = 'memory-match'`
    )
      .bind(user.id)
      .first<{ best_moves: number | null }>();

    return jsonResponse({ bestMoves: bestRow?.best_moves ?? null });
  }

  if (path === '/api/arcade/memory-match/complete' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      difficulty?: 'easy' | 'medium' | 'hard';
      moves?: number;
      elapsedSec?: number;
    } | null;

    const difficulty = body?.difficulty || 'easy';
    const moves = Math.max(4, Math.round(Number(body?.moves || 0)));
    const elapsedSec = Math.max(1, Math.round(Number(body?.elapsedSec || 0)));

    const rewardMap = { easy: 15, medium: 20, hard: 25 };
    const rewardCountRow = await env.DB.prepare(
      `SELECT COUNT(*) as cnt FROM arcade_plays
       WHERE user_id = ? AND game_type = 'memory-match' AND play_date = ? AND points_awarded > 0`
    )
      .bind(user.id, today)
      .first<{ cnt: number }>();

    const pointsAwarded =
      (rewardCountRow?.cnt || 0) < DAILY_SKILL_REWARD_CAP ? rewardMap[difficulty] || 15 : 0;
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'memory-match', ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ difficulty, moves, elapsedSec }),
        pointsAwarded,
        moves,
        createdAt
      )
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'memory-match', pointsAwarded);
    return jsonResponse({ pointsAwarded, newBalance });
  }

  // 7. NUMBER PUZZLE
  if (path === '/api/arcade/number-puzzle/history' && request.method === 'GET') {
    const bestRow = await env.DB.prepare(
      `SELECT MIN(metric_value) as best_sec FROM arcade_plays
       WHERE user_id = ? AND game_type = 'number-puzzle'`
    )
      .bind(user.id)
      .first<{ best_sec: number | null }>();

    return jsonResponse({ bestTimeSec: bestRow?.best_sec ?? null });
  }

  if (path === '/api/arcade/number-puzzle/complete' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      gridSize?: 3 | 4;
      moves?: number;
      elapsedSec?: number;
    } | null;

    const gridSize = body?.gridSize === 4 ? 4 : 3;
    const moves = Math.max(1, Math.round(Number(body?.moves || 0)));
    const elapsedSec = Math.max(1, Math.round(Number(body?.elapsedSec || 0)));

    const rewardCountRow = await env.DB.prepare(
      `SELECT COUNT(*) as cnt FROM arcade_plays
       WHERE user_id = ? AND game_type = 'number-puzzle' AND play_date = ? AND points_awarded > 0`
    )
      .bind(user.id, today)
      .first<{ cnt: number }>();

    const pointsAwarded =
      (rewardCountRow?.cnt || 0) < DAILY_SKILL_REWARD_CAP ? (gridSize === 4 ? 35 : 20) : 0;
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'number-puzzle', ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ gridSize, moves, elapsedSec }),
        pointsAwarded,
        elapsedSec,
        createdAt
      )
      .run();

    const newBalance = await awardArcadePoints(env.DB, user.id, playId, 'number-puzzle', pointsAwarded);
    return jsonResponse({ pointsAwarded, newBalance });
  }

  return null;
}
