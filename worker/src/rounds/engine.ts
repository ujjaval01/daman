import type { DbRound, DbSelection, GameType } from '../types';
import {
  computeRoundCommitment,
  getPredictionMultiplier,
  isPredictionCorrect,
  isValidSelectionOption,
  mapNumberToColour,
  mapNumberToSize,
} from '../games/logic';
import { randomHex, secureRandomInt } from '../utils/crypto';
import { getDailyPeriodKey, getWeeklyPeriodKey, nowIso } from '../utils/date';

export interface EngineConfig {
  maintenanceMode: boolean;
  roundsPaused: boolean;
  roundDurationSec: number;
  selectionWindowSec: number;
  rewardPointsPerWin: number;
  dailyRewardPoints: number;
}

export async function getEngineConfig(db: D1Database): Promise<EngineConfig> {
  const rows = await db.prepare('SELECT key, value FROM app_config').all<{ key: string; value: string }>();
  const map = new Map<string, string>();
  for (const r of rows.results || []) {
    map.set(r.key, r.value);
  }
  return {
    maintenanceMode: map.get('maintenance_mode') === 'true',
    roundsPaused: map.get('rounds_paused') === 'true',
    roundDurationSec: Math.max(20, parseInt(map.get('round_duration_sec') || '60', 10) || 60),
    selectionWindowSec: Math.max(10, parseInt(map.get('selection_window_sec') || '45', 10) || 45),
    rewardPointsPerWin: Math.max(1, parseInt(map.get('reward_points_per_win') || '10', 10) || 10),
    dailyRewardPoints: Math.max(1, parseInt(map.get('daily_reward_points') || '50', 10) || 50),
  };
}

function generateRoundId(gameType: GameType): string {
  const prefix = gameType === 'colour' ? 'CLR' : gameType === 'big-small' ? 'BSZ' : 'NUM';
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const rand = randomHex(2).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export function serializeRound(r: DbRound) {
  return {
    id: r.id,
    gameType: r.game_type,
    status: r.status,
    startAt: r.start_at,
    selectionDeadline: r.selection_deadline,
    endAt: r.end_at,
    serverTime: nowIso(),
    resultNumber: r.status === 'finalized' ? r.result_number : null,
    resultColour: r.status === 'finalized' ? r.result_colour : null,
    resultSize: r.status === 'finalized' ? r.result_size : null,
    seedCommitment: r.seed_commitment,
    revealedSeed: r.status === 'finalized' ? r.revealed_seed : null,
    finalizedAt: r.finalized_at,
  };
}

/**
 * Atomically finalizes a single overdue round and awards points idempotently.
 */
export async function finalizeRoundById(db: D1Database, roundId: string, rewardPointsPerWin: number): Promise<void> {
  const secret = await db
    .prepare('SELECT secret_seed, secret_number FROM round_secrets WHERE round_id = ?')
    .bind(roundId)
    .first<{ secret_seed: string; secret_number: number }>();

  const resultNumber = secret ? secret.secret_number : secureRandomInt(10);
  const revealedSeed = secret ? secret.secret_seed : randomHex(24);
  const resultColour = mapNumberToColour(resultNumber);
  const resultSize = mapNumberToSize(resultNumber);
  const finalizedAt = nowIso();

  // Atomic guard: only one concurrent caller can transition status to 'finalized'
  const updateRes = await db
    .prepare(
      `UPDATE game_rounds
       SET status = 'finalized',
           result_number = ?,
           result_colour = ?,
           result_size = ?,
           revealed_seed = ?,
           finalized_at = ?
       WHERE id = ? AND status IN ('open', 'locked')`
    )
    .bind(resultNumber, resultColour, resultSize, revealedSeed, finalizedAt, roundId)
    .run();

  if (!updateRes.meta?.changes || updateRes.meta.changes === 0) {
    return;
  }

  const round = await db
    .prepare('SELECT game_type FROM game_rounds WHERE id = ?')
    .bind(roundId)
    .first<{ game_type: GameType }>();

  if (!round) return;

  const selections = await db
    .prepare('SELECT * FROM game_selections WHERE round_id = ? AND is_correct IS NULL')
    .bind(roundId)
    .all<DbSelection>();

  const dailyKey = getDailyPeriodKey();
  const weeklyKey = getWeeklyPeriodKey();
  const statements: D1PreparedStatement[] = [];

  for (const sel of selections.results || []) {
    const correct = isPredictionCorrect(round.game_type, sel.selected_option, resultNumber);
    const multiplier = getPredictionMultiplier(round.game_type, sel.selected_option, resultNumber);
    const stake = sel.stake_amount > 0 ? sel.stake_amount : rewardPointsPerWin;
    const points = correct ? Math.round(stake * multiplier) : 0;

    statements.push(
      db
        .prepare('UPDATE game_selections SET is_correct = ?, multiplier = ?, awarded_points = ? WHERE id = ?')
        .bind(correct ? 1 : 0, multiplier, points, sel.id)
    );

    if (correct) {
      statements.push(
        db
          .prepare(
            `UPDATE users
             SET total_score = total_score + ?,
                 games_played = games_played + 1,
                 correct_predictions = correct_predictions + 1,
                 streak = streak + 1
             WHERE id = ?`
          )
          .bind(points, sel.user_id)
      );
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO score_ledger (id, user_id, round_id, transaction_type, points, idempotency_key, created_at)
             VALUES (?, ?, ?, 'round_win', ?, ?, ?)`
          )
          .bind(
            crypto.randomUUID(),
            sel.user_id,
            roundId,
            points,
            `round:${roundId}:${sel.user_id}`,
            finalizedAt
          )
      );
    } else {
      statements.push(
        db
          .prepare(
            `UPDATE users
             SET games_played = games_played + 1,
                 streak = 0
             WHERE id = ?`
          )
          .bind(sel.user_id)
      );
    }

    // Update daily, weekly, and all-time leaderboard aggregates
    for (const [periodType, periodKey] of [
      ['daily', dailyKey],
      ['weekly', weeklyKey],
      ['all-time', 'all'],
    ] as const) {
      statements.push(
        db
          .prepare(
            `INSERT INTO leaderboard_stats (id, user_id, period_type, period_key, total_score, games_played, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT(user_id, period_type, period_key) DO UPDATE SET
               total_score = total_score + excluded.total_score,
               games_played = games_played + 1,
               updated_at = excluded.updated_at`
          )
          .bind(crypto.randomUUID(), sel.user_id, periodType, periodKey, points, finalizedAt)
      );
    }
  }

  // Clean up secret after finalization
  statements.push(db.prepare('DELETE FROM round_secrets WHERE round_id = ?').bind(roundId));

  if (statements.length > 0) {
    await db.batch(statements);
  }
}

/**
 * Transitions any overdue rounds across all game types (used on request & cron).
 */
export async function processRoundLifecycle(db: D1Database, gameType?: GameType): Promise<void> {
  const cfg = await getEngineConfig(db);
  const now = nowIso();

  // 1. Lock rounds past selection_deadline
  const lockQuery = gameType
    ? db
        .prepare(
          `UPDATE game_rounds SET status = 'locked'
           WHERE game_type = ? AND status = 'open' AND selection_deadline <= ?`
        )
        .bind(gameType, now)
    : db
        .prepare(
          `UPDATE game_rounds SET status = 'locked'
           WHERE status = 'open' AND selection_deadline <= ?`
        )
        .bind(now);
  await lockQuery.run();

  // 2. Finalize overdue rounds
  const overdueQuery = gameType
    ? db
        .prepare(
          `SELECT id FROM game_rounds
           WHERE game_type = ? AND status IN ('open', 'locked') AND end_at <= ?`
        )
        .bind(gameType, now)
    : db
        .prepare(
          `SELECT id FROM game_rounds
           WHERE status IN ('open', 'locked') AND end_at <= ?`
        )
        .bind(now);

  const overdue = await overdueQuery.all<{ id: string }>();
  for (const r of overdue.results || []) {
    await finalizeRoundById(db, r.id, cfg.rewardPointsPerWin);
  }
}

export async function getOrCreateActiveRound(
  db: D1Database,
  gameType: GameType
): Promise<DbRound> {
  await processRoundLifecycle(db, gameType);
  const cfg = await getEngineConfig(db);

  const existing = await db
    .prepare(
      `SELECT * FROM game_rounds
       WHERE game_type = ? AND status IN ('open', 'locked', 'paused')
       ORDER BY created_at DESC LIMIT 1`
    )
    .bind(gameType)
    .first<DbRound>();

  if (existing) {
    return existing;
  }

  const nowMs = Date.now();
  const startAt = new Date(nowMs).toISOString();
  const selectionWindow = Math.min(cfg.selectionWindowSec, cfg.roundDurationSec - 5);
  const selectionDeadline = new Date(nowMs + selectionWindow * 1000).toISOString();
  const endAt = new Date(nowMs + cfg.roundDurationSec * 1000).toISOString();

  const roundId = generateRoundId(gameType);
  const secretNumber = secureRandomInt(10);
  const secretSeed = randomHex(24);
  const commitment = await computeRoundCommitment(roundId, secretSeed, secretNumber);
  const status = cfg.roundsPaused ? 'paused' : 'open';

  await db.batch([
    db
      .prepare(
        `INSERT INTO game_rounds (
           id, game_type, status, start_at, selection_deadline, end_at,
           seed_commitment, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(roundId, gameType, status, startAt, selectionDeadline, endAt, commitment, startAt),
    db
      .prepare(
        `INSERT INTO round_secrets (round_id, secret_seed, secret_number)
         VALUES (?, ?, ?)`
      )
      .bind(roundId, secretSeed, secretNumber),
  ]);

  const created = await db
    .prepare('SELECT * FROM game_rounds WHERE id = ?')
    .bind(roundId)
    .first<DbRound>();

  return created!;
}

export async function submitUserSelection(
  db: D1Database,
  userId: string,
  roundId: string,
  selectedOption: string,
  stakeAmount = 10
): Promise<{ selection: DbSelection; round: DbRound; newBalance: number } | { error: string; status: number }> {
  const stake = Math.round(Number(stakeAmount));
  if (!Number.isFinite(stake) || stake < 5 || stake > 5000) {
    return { error: 'Entry amount must be between 5 and 5000 AC.', status: 400 };
  }

  const round = await db
    .prepare('SELECT * FROM game_rounds WHERE id = ?')
    .bind(roundId)
    .first<DbRound>();

  if (!round) {
    return { error: 'Round not found.', status: 404 };
  }

  await processRoundLifecycle(db, round.game_type);

  const freshRound = await db
    .prepare('SELECT * FROM game_rounds WHERE id = ?')
    .bind(roundId)
    .first<DbRound>();

  if (!freshRound || freshRound.status !== 'open') {
    return { error: 'Selection window for this round is closed.', status: 400 };
  }

  if (new Date(freshRound.selection_deadline).getTime() <= Date.now()) {
    return { error: 'Selection deadline has passed.', status: 400 };
  }

  const normalized = selectedOption.trim().toLowerCase();
  if (!isValidSelectionOption(freshRound.game_type, normalized)) {
    return { error: 'Invalid selection option for this game mode.', status: 400 };
  }

  const existing = await db
    .prepare('SELECT id FROM game_selections WHERE round_id = ? AND user_id = ?')
    .bind(roundId, userId)
    .first<{ id: string }>();

  if (existing) {
    return { error: 'You have already submitted a prediction for this round.', status: 409 };
  }

  // Atomic balance deduction
  const deductRes = await db
    .prepare('UPDATE users SET total_score = total_score - ? WHERE id = ? AND total_score >= ?')
    .bind(stake, userId, stake)
    .run();

  if (!deductRes.meta?.changes || deductRes.meta.changes === 0) {
    return { error: `Insufficient AC balance. Need ${stake} AC to enter.`, status: 400 };
  }

  const selectionId = crypto.randomUUID();
  const createdAt = nowIso();

  try {
    await db
      .prepare(
        `INSERT INTO game_selections (id, round_id, user_id, selected_option, stake_amount, multiplier, awarded_points, created_at)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?)`
      )
      .bind(selectionId, roundId, userId, normalized, stake, createdAt)
      .run();
  } catch {
    // Refund on duplicate/constraint error
    await db.prepare('UPDATE users SET total_score = total_score + ? WHERE id = ?').bind(stake, userId).run();
    return { error: 'Duplicate selection rejected.', status: 409 };
  }

  const [inserted, userRow] = await Promise.all([
    db.prepare('SELECT * FROM game_selections WHERE id = ?').bind(selectionId).first<DbSelection>(),
    db.prepare('SELECT total_score FROM users WHERE id = ?').bind(userId).first<{ total_score: number }>(),
  ]);

  return { selection: inserted!, round: freshRound, newBalance: userRow?.total_score ?? 0 };
}
