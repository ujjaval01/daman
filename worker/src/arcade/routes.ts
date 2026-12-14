import type { Env } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';
import { secureRandomInt } from '../utils/crypto';
import { getDailyPeriodKey, getWeeklyPeriodKey, nowIso } from '../utils/date';
import { errorResponse, jsonResponse } from '../utils/http';

export const SPIN_SEGMENTS = [
  { id: 'seg-1', label: '0x', multiplier: 0 },
  { id: 'seg-2', label: '1.5x', multiplier: 1.5 },
  { id: 'seg-3', label: '0.5x', multiplier: 0.5 },
  { id: 'seg-4', label: '5x', multiplier: 5 },
  { id: 'seg-5', label: '1x', multiplier: 1 },
  { id: 'seg-6', label: '2x', multiplier: 2 },
  { id: 'seg-7', label: '3x', multiplier: 3 },
  { id: 'seg-8', label: '0x', multiplier: 0 },
];

const SCRATCH_PRIZES = [
  { symbol: '💀', prizeLabel: 'Empty Card (0x)', multiplier: 0 },
  { symbol: '🪙', prizeLabel: 'Break Even (1x)', multiplier: 1 },
  { symbol: '🍀', prizeLabel: 'Lucky Clover (2x)', multiplier: 2 },
  { symbol: '🌟', prizeLabel: 'Star Match (3x)', multiplier: 3 },
  { symbol: '💎', prizeLabel: 'Diamond Jackpot (5x)', multiplier: 5 },
];

const TICKET_POOL = ['TK-1042', 'TK-2819', 'TK-4405', 'TK-7731', 'TK-8920', 'TK-9514'];

function parseStake(raw: unknown, defaultVal = 10): number | null {
  const n = Math.round(Number(raw ?? defaultVal));
  if (!Number.isFinite(n) || n < 5 || n > 5000) return null;
  return n;
}

async function deductStake(db: D1Database, userId: string, stake: number): Promise<boolean> {
  const res = await db
    .prepare('UPDATE users SET total_score = total_score - ? WHERE id = ? AND total_score >= ?')
    .bind(stake, userId, stake)
    .run();
  return Boolean(res.meta?.changes && res.meta.changes > 0);
}

async function getQaOutcomeMode(db: D1Database): Promise<'fair' | 'force_win' | 'force_lose'> {
  const row = await db
    .prepare(`SELECT value FROM app_config WHERE key = 'qa_outcome_mode'`)
    .first<{ value: string }>();
  if (row?.value === 'force_win' || row?.value === 'force_lose') return row.value;
  return 'fair';
}

async function getBalance(db: D1Database, userId: string): Promise<number> {
  const row = await db
    .prepare('SELECT total_score FROM users WHERE id = ?')
    .bind(userId)
    .first<{ total_score: number }>();
  return row?.total_score ?? 0;
}

async function creditPayout(
  db: D1Database,
  userId: string,
  playId: string,
  gameType: string,
  payout: number,
  isWin: boolean,
  incrementGameStats = false
): Promise<number> {
  const ts = nowIso();
  const dailyKey = getDailyPeriodKey();
  const weeklyKey = getWeeklyPeriodKey();
  const stmts: D1PreparedStatement[] = [];

  if (payout > 0) {
    stmts.push(
      db
        .prepare(
          incrementGameStats
            ? `UPDATE users SET total_score = total_score + ?, games_played = games_played + 1, correct_predictions = correct_predictions + ? WHERE id = ?`
            : `UPDATE users SET total_score = total_score + ? WHERE id = ?`
        )
        .bind(...(incrementGameStats ? [payout, isWin ? 1 : 0, userId] : [payout, userId]))
    );
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO score_ledger (id, user_id, transaction_type, points, idempotency_key, created_at)
           VALUES (?, ?, 'round_win', ?, ?, ?)`
        )
        .bind(crypto.randomUUID(), userId, payout, `arcade:${gameType}:${playId}`, ts)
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
          .bind(crypto.randomUUID(), userId, periodType, periodKey, payout, ts)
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
  return getBalance(db, userId);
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
    const rows = await env.DB.prepare(
      `SELECT id, outcome, stake_amount, multiplier, points_awarded, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'lucky-spin'
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        stake_amount: number;
        multiplier: number;
        points_awarded: number;
        created_at: string;
      }>();

    return jsonResponse({
      history: (rows.results || []).map((r) => ({
        id: r.id,
        label: r.outcome,
        stakeAmount: r.stake_amount,
        multiplier: r.multiplier,
        pointsAwarded: r.points_awarded,
        createdAt: r.created_at,
      })),
    });
  }

  if (path === '/api/arcade/lucky-spin/spin' && request.method === 'POST') {
    const rl = checkRateLimit(`spin:${user.id}:${getClientIp(request)}`, 20, 60_000);
    if (!rl.allowed) return errorResponse('Too many spin requests.', 429);

    const body = (await request.json().catch(() => null)) as { stakeAmount?: number } | null;
    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const qaMode = await getQaOutcomeMode(env.DB);
    let index = secureRandomInt(SPIN_SEGMENTS.length);
    if (qaMode === 'force_lose') index = 0; // 0x segment
    if (qaMode === 'force_win') index = 5; // 2x segment
    const segment = SPIN_SEGMENTS[index];
    const payout = Math.round(stake * segment.multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'lucky-spin', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(playId, user.id, today, segment.label, stake, segment.multiplier, payout, index, createdAt)
      .run();

    const newBalance = await creditPayout(
      env.DB,
      user.id,
      playId,
      'lucky-spin',
      payout,
      segment.multiplier > 1,
      true
    );

    return jsonResponse({
      index,
      segment,
      record: {
        id: playId,
        label: segment.label,
        stakeAmount: stake,
        multiplier: segment.multiplier,
        pointsAwarded: payout,
        createdAt,
      },
      newBalance,
    });
  }

  // 2. SCRATCH CARD
  if (path === '/api/arcade/scratch-card/status' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, outcome, stake_amount, multiplier, points_awarded, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'scratch-card'
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        stake_amount: number;
        multiplier: number;
        points_awarded: number;
        created_at: string;
      }>();

    return jsonResponse({
      history: (rows.results || []).map((r) => {
        const parsed = JSON.parse(r.outcome) as { symbol: string; prizeLabel: string };
        return {
          id: r.id,
          symbol: parsed.symbol,
          prizeLabel: parsed.prizeLabel,
          stakeAmount: r.stake_amount,
          multiplier: r.multiplier,
          pointsAwarded: r.points_awarded,
          createdAt: r.created_at,
        };
      }),
    });
  }

  if (path === '/api/arcade/scratch-card/reveal' && request.method === 'POST') {
    const rl = checkRateLimit(`scratch:${user.id}:${getClientIp(request)}`, 20, 60_000);
    if (!rl.allowed) return errorResponse('Too many requests.', 429);

    const body = (await request.json().catch(() => null)) as { stakeAmount?: number } | null;
    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const qaMode = await getQaOutcomeMode(env.DB);
    let prizeIdx = secureRandomInt(SCRATCH_PRIZES.length);
    if (qaMode === 'force_lose') prizeIdx = 0; // 0x Empty Card
    if (qaMode === 'force_win') prizeIdx = 3; // 3x Star Match
    const picked = SCRATCH_PRIZES[prizeIdx];
    const payout = Math.round(stake * picked.multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, created_at)
       VALUES (?, ?, 'scratch-card', ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ symbol: picked.symbol, prizeLabel: picked.prizeLabel }),
        stake,
        picked.multiplier,
        payout,
        createdAt
      )
      .run();

    const newBalance = await creditPayout(
      env.DB,
      user.id,
      playId,
      'scratch-card',
      payout,
      picked.multiplier > 1,
      true
    );

    return jsonResponse({
      record: {
        id: playId,
        symbol: picked.symbol,
        prizeLabel: picked.prizeLabel,
        stakeAmount: stake,
        multiplier: picked.multiplier,
        pointsAwarded: payout,
        createdAt,
      },
      newBalance,
    });
  }

  // 3. LUCKY DRAW (Instant 5x Ticket Draw)
  if (path === '/api/arcade/lucky-draw/current' && request.method === 'GET') {
    const history = await env.DB.prepare(
      `SELECT id, draw_id, ticket_number, status, stake_amount, multiplier, points_awarded, created_at
       FROM lucky_draw_entries WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 12`
    )
      .bind(user.id)
      .all<{
        id: string;
        draw_id: string;
        ticket_number: string;
        status: string;
        stake_amount: number;
        multiplier: number;
        points_awarded: number;
        created_at: string;
      }>();

    return jsonResponse({
      history: (history.results || []).map((h) => ({
        id: h.id,
        drawId: h.draw_id,
        ticketNumber: h.ticket_number,
        status: h.status,
        stakeAmount: h.stake_amount,
        multiplier: h.multiplier,
        pointsAwarded: h.points_awarded,
        createdAt: h.created_at,
      })),
    });
  }

  if (path === '/api/arcade/lucky-draw/join' && request.method === 'POST') {
    const body = (await request.json().catch(() => null)) as {
      ticketNumber?: string;
      stakeAmount?: number;
    } | null;
    const ticketNumber = body?.ticketNumber?.trim() || '';
    if (!TICKET_POOL.includes(ticketNumber)) {
      return errorResponse('Invalid ticket number.', 400);
    }

    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const qaMode = await getQaOutcomeMode(env.DB);
    let winningTicket = TICKET_POOL[secureRandomInt(TICKET_POOL.length)];
    if (qaMode === 'force_win') winningTicket = ticketNumber;
    if (qaMode === 'force_lose') {
      winningTicket = TICKET_POOL.find((t) => t !== ticketNumber) || TICKET_POOL[0];
    }
    const won = winningTicket === ticketNumber;
    const multiplier = won ? 5 : 0;
    const payout = won ? stake * 5 : 0;
    const drawId = `DRW-${Date.now().toString().slice(-6)}`;
    const entryId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO lucky_draw_entries (id, draw_id, user_id, ticket_number, status, stake_amount, multiplier, points_awarded, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        entryId,
        drawId,
        user.id,
        ticketNumber,
        won ? 'won' : 'completed',
        stake,
        multiplier,
        payout,
        createdAt
      )
      .run();

    const newBalance = await creditPayout(env.DB, user.id, entryId, 'lucky-draw', payout, won, true);

    return jsonResponse({
      winningTicket,
      entry: {
        id: entryId,
        drawId,
        ticketNumber,
        status: won ? 'won' : 'completed',
        stakeAmount: stake,
        multiplier,
        pointsAwarded: payout,
        createdAt,
      },
      newBalance,
    });
  }

  // 4. DICE PREDICTION
  if (path === '/api/arcade/dice/history' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'dice'
       ORDER BY created_at DESC LIMIT 15`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        stake_amount: number;
        multiplier: number;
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
          stakeAmount: r.stake_amount,
          multiplier: r.multiplier,
          pointsAwarded: r.points_awarded,
          createdAt: r.created_at,
        };
      }),
    });
  }

  if (path === '/api/arcade/dice/roll' && request.method === 'POST') {
    const rl = checkRateLimit(`dice:${user.id}:${getClientIp(request)}`, 25, 60_000);
    if (!rl.allowed) return errorResponse('Too many rolls. Slow down a bit.', 429);

    const body = (await request.json().catch(() => null)) as {
      parity?: 'odd' | 'even' | null;
      range?: 'low' | 'high' | null;
      stakeAmount?: number;
    } | null;

    const parity = body?.parity || null;
    const range = body?.range || null;
    if (!parity && !range) {
      return errorResponse('Select Odd/Even or Low/High before rolling.', 400);
    }

    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const qaMode = await getQaOutcomeMode(env.DB);
    let rolledFace = secureRandomInt(6) + 1;
    if (qaMode === 'force_win' || qaMode === 'force_lose') {
      const faces = [1, 2, 3, 4, 5, 6];
      const matchFace = faces.find((f) => {
        const pOk = parity ? (parity === 'odd' ? f % 2 === 1 : f % 2 === 0) : true;
        const rOk = range ? (range === 'high' ? f >= 4 : f <= 3) : true;
        return qaMode === 'force_win' ? pOk && rOk : !(pOk && rOk);
      });
      if (matchFace) rolledFace = matchFace;
    }
    const isOdd = rolledFace % 2 === 1;
    const isHigh = rolledFace >= 4;
    const parityOk = parity ? (parity === 'odd' ? isOdd : !isOdd) : true;
    const rangeOk = range ? (range === 'high' ? isHigh : !isHigh) : true;
    const matched = parityOk && rangeOk;

    const multiplier = matched ? (parity && range ? 3 : 2) : 0;
    const payout = Math.round(stake * multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'dice', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ selectedParity: parity, selectedRange: range, matched }),
        stake,
        multiplier,
        payout,
        rolledFace,
        createdAt
      )
      .run();

    const newBalance = await creditPayout(env.DB, user.id, playId, 'dice', payout, matched, true);

    return jsonResponse({
      record: {
        id: playId,
        rolledFace,
        selectedParity: parity,
        selectedRange: range,
        matched,
        stakeAmount: stake,
        multiplier,
        pointsAwarded: payout,
        createdAt,
      },
      newBalance,
    });
  }

  // 5. REACTION CHALLENGE
  if (path === '/api/arcade/reaction/history' && request.method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at FROM arcade_plays
       WHERE user_id = ? AND game_type = 'reaction'
       ORDER BY created_at DESC LIMIT 15`
    )
      .bind(user.id)
      .all<{
        id: string;
        outcome: string;
        stake_amount: number;
        multiplier: number;
        points_awarded: number;
        metric_value: number;
        created_at: string;
      }>();

    const bestRow = await env.DB.prepare(
      `SELECT MIN(metric_value) as best_ms, AVG(metric_value) as avg_ms
       FROM arcade_plays WHERE user_id = ? AND game_type = 'reaction' AND metric_value > 0`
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
        stakeAmount: r.stake_amount,
        multiplier: r.multiplier,
        pointsAwarded: r.points_awarded,
        createdAt: r.created_at,
      })),
    });
  }

  if (path === '/api/arcade/reaction/submit' && request.method === 'POST') {
    const rl = checkRateLimit(`react:${user.id}:${getClientIp(request)}`, 25, 60_000);
    if (!rl.allowed) return errorResponse('Too many attempts.', 429);

    const body = (await request.json().catch(() => null)) as {
      reactionMs?: number;
      stakeAmount?: number;
      early?: boolean;
    } | null;
    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const early = Boolean(body?.early);
    const reactionMs = early ? 0 : Math.round(Number(body?.reactionMs || 0));
    if (!early && (reactionMs < 60 || reactionMs > 10_000)) {
      return errorResponse('Invalid reaction time.', 400);
    }

    let multiplier = 0;
    let rating = 'Missed (0x)';
    if (!early) {
      if (reactionMs < 220) {
        multiplier = 3;
        rating = 'Lightning (3x)';
      } else if (reactionMs < 320) {
        multiplier = 2;
        rating = 'Fast (2x)';
      } else if (reactionMs < 450) {
        multiplier = 1;
        rating = 'Steady (1x)';
      } else {
        multiplier = 0;
        rating = 'Slow (0x)';
      }
    } else {
      rating = 'Early Tap (0x)';
    }

    const payout = Math.round(stake * multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'reaction', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(playId, user.id, today, rating, stake, multiplier, payout, reactionMs, createdAt)
      .run();

    const newBalance = await creditPayout(
      env.DB,
      user.id,
      playId,
      'reaction',
      payout,
      multiplier > 1,
      true
    );

    return jsonResponse({
      attempt: {
        id: playId,
        reactionMs,
        rating,
        stakeAmount: stake,
        multiplier,
        pointsAwarded: payout,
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
      stakeAmount?: number;
      forfeit?: boolean;
    } | null;

    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const difficulty = body?.difficulty || 'easy';
    const moves = Math.max(1, Math.round(Number(body?.moves || 0)));
    const elapsedSec = Math.max(1, Math.round(Number(body?.elapsedSec || 0)));
    const forfeit = Boolean(body?.forfeit);

    let multiplier = 0;
    if (!forfeit) {
      if (difficulty === 'easy') multiplier = moves <= 8 ? 2 : 1;
      else if (difficulty === 'medium') multiplier = moves <= 12 ? 2.5 : 1;
      else multiplier = moves <= 16 ? 3 : 1;
    }

    const payout = Math.round(stake * multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'memory-match', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ difficulty, moves, elapsedSec, forfeit }),
        stake,
        multiplier,
        payout,
        moves,
        createdAt
      )
      .run();

    const newBalance = await creditPayout(
      env.DB,
      user.id,
      playId,
      'memory-match',
      payout,
      multiplier > 1,
      true
    );
    return jsonResponse({ multiplier, pointsAwarded: payout, newBalance });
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
      stakeAmount?: number;
      forfeit?: boolean;
    } | null;

    const stake = parseStake(body?.stakeAmount);
    if (!stake) return errorResponse('Entry amount must be between 5 and 5000 AC.', 400);

    if (!(await deductStake(env.DB, user.id, stake))) {
      return errorResponse(`Insufficient AC balance. Need ${stake} AC.`, 400);
    }

    const gridSize = body?.gridSize === 4 ? 4 : 3;
    const moves = Math.max(1, Math.round(Number(body?.moves || 0)));
    const elapsedSec = Math.max(1, Math.round(Number(body?.elapsedSec || 0)));
    const forfeit = Boolean(body?.forfeit);

    let multiplier = 0;
    if (!forfeit) {
      if (gridSize === 3) multiplier = elapsedSec <= 60 ? 2 : 1;
      else multiplier = elapsedSec <= 150 ? 3 : 1;
    }

    const payout = Math.round(stake * multiplier);
    const playId = crypto.randomUUID();
    const createdAt = nowIso();

    await env.DB.prepare(
      `INSERT INTO arcade_plays (id, user_id, game_type, play_date, outcome, stake_amount, multiplier, points_awarded, metric_value, created_at)
       VALUES (?, ?, 'number-puzzle', ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        playId,
        user.id,
        today,
        JSON.stringify({ gridSize, moves, elapsedSec, forfeit }),
        stake,
        multiplier,
        payout,
        elapsedSec,
        createdAt
      )
      .run();

    const newBalance = await creditPayout(
      env.DB,
      user.id,
      playId,
      'number-puzzle',
      payout,
      multiplier > 1,
      true
    );
    return jsonResponse({ multiplier, pointsAwarded: payout, newBalance });
  }

  return null;
}
