import type { DbRound, DbSelection, Env, GameType } from '../types';
import { authenticateRequest } from '../middleware/auth';
import { checkRateLimit, getClientIp } from '../middleware/rateLimit';
import { errorResponse, jsonResponse } from '../utils/http';
import {
  getEngineConfig,
  getOrCreateActiveRound,
  processRoundLifecycle,
  serializeRound,
  submitUserSelection,
} from './engine';

const VALID_GAME_TYPES = new Set<GameType>(['colour', 'big-small', 'number']);

function serializeSelection(s: DbSelection & { game_type?: string; result_number?: number | null; result_colour?: string | null; result_size?: string | null }) {
  return {
    id: s.id,
    roundId: s.round_id,
    gameType: s.game_type || 'colour',
    selectedOption: s.selected_option,
    stakeAmount: s.stake_amount ?? 10,
    multiplier: s.multiplier ?? 0,
    awardedPoints: s.awarded_points,
    isCorrect: s.is_correct === null ? null : s.is_correct === 1,
    resultNumber: s.result_number ?? null,
    resultColour: s.result_colour ?? null,
    resultSize: s.result_size ?? null,
    createdAt: s.created_at,
  };
}

export async function handleRoundRoutes(
  request: Request,
  env: Env,
  path: string,
  url: URL
): Promise<Response | null> {
  if (path === '/api/games' && request.method === 'GET') {
    const cfg = await getEngineConfig(env.DB);
    return jsonResponse({
      games: [
        {
          type: 'colour',
          title: 'Colour Prediction',
          subtitle: 'Red • Green • Violet',
          description: 'Predict the colour of the server-generated digit.',
          roundDurationSec: cfg.roundDurationSec,
          selectionWindowSec: cfg.selectionWindowSec,
          rewardPoints: cfg.rewardPointsPerWin,
        },
        {
          type: 'big-small',
          title: 'Big / Small',
          subtitle: 'Small (0–4) • Big (5–9)',
          description: 'Predict whether the winning digit is Small or Big.',
          roundDurationSec: cfg.roundDurationSec,
          selectionWindowSec: cfg.selectionWindowSec,
          rewardPoints: cfg.rewardPointsPerWin,
        },
        {
          type: 'number',
          title: 'Number Prediction',
          subtitle: 'Digits 0–9',
          description: 'Predict the exact winning digit from 0 to 9.',
          roundDurationSec: cfg.roundDurationSec,
          selectionWindowSec: cfg.selectionWindowSec,
          rewardPoints: cfg.rewardPointsPerWin,
        },
      ],
    });
  }

  if (path === '/api/rounds/current' && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const rawType = (url.searchParams.get('gameType') || 'colour') as GameType;
    if (!VALID_GAME_TYPES.has(rawType)) {
      return errorResponse('Invalid gameType parameter.', 400);
    }

    const round = await getOrCreateActiveRound(env.DB, rawType);
    const userSelection = await env.DB.prepare(
      `SELECT gs.*, gr.game_type FROM game_selections gs
       JOIN game_rounds gr ON gr.id = gs.round_id
       WHERE gs.round_id = ? AND gs.user_id = ?`
    )
      .bind(round.id, auth.user.id)
      .first<DbSelection & { game_type: string }>();

    const recent = await env.DB.prepare(
      `SELECT * FROM game_rounds
       WHERE game_type = ? AND status = 'finalized'
       ORDER BY finalized_at DESC LIMIT 10`
    )
      .bind(rawType)
      .all<DbRound>();

    return jsonResponse({
      round: serializeRound(round),
      userSelection: userSelection ? serializeSelection(userSelection) : null,
      recentResults: (recent.results || []).map(serializeRound),
    });
  }

  if (path === '/api/rounds/history' && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    await processRoundLifecycle(env.DB);
    const gameType = url.searchParams.get('gameType') as GameType | null;
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '15', 10) || 15));
    const offset = (page - 1) * limit;

    const where = gameType && VALID_GAME_TYPES.has(gameType)
      ? `WHERE status = 'finalized' AND game_type = ?`
      : `WHERE status = 'finalized'`;
    const binds = gameType && VALID_GAME_TYPES.has(gameType) ? [gameType] : [];

    const countRow = await env.DB.prepare(`SELECT COUNT(*) as total FROM game_rounds ${where}`)
      .bind(...binds)
      .first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT * FROM game_rounds ${where} ORDER BY finalized_at DESC LIMIT ? OFFSET ?`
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

  const selectionMatch = path.match(/^\/api\/rounds\/([^/]+)\/selection$/);
  if (selectionMatch && request.method === 'POST') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const ip = getClientIp(request);
    const rl = checkRateLimit(`select:${auth.user.id}:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return errorResponse('Too many requests. Slow down.', 429);
    }

    const roundId = decodeURIComponent(selectionMatch[1]);
    const body = await request.json().catch(() => null) as { selectedOption?: string; stakeAmount?: number } | null;
    const selectedOption = body?.selectedOption || '';
    const stakeAmount = body?.stakeAmount ?? 10;

    const result = await submitUserSelection(env.DB, auth.user.id, roundId, selectedOption, stakeAmount);
    if ('error' in result) {
      return errorResponse(result.error, result.status);
    }

    return jsonResponse({
      selection: serializeSelection({ ...result.selection, game_type: result.round.game_type }),
      round: serializeRound(result.round),
      newBalance: result.newBalance,
    });
  }

  const resultMatch = path.match(/^\/api\/rounds\/([^/]+)\/result$/);
  if (resultMatch && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    const roundId = decodeURIComponent(resultMatch[1]);
    await processRoundLifecycle(env.DB);

    const round = await env.DB.prepare('SELECT * FROM game_rounds WHERE id = ?')
      .bind(roundId)
      .first<DbRound>();

    if (!round) {
      return errorResponse('Round not found', 404);
    }

    const sel = await env.DB.prepare(
      `SELECT gs.*, gr.game_type FROM game_selections gs
       JOIN game_rounds gr ON gr.id = gs.round_id
       WHERE gs.round_id = ? AND gs.user_id = ?`
    )
      .bind(roundId, auth.user.id)
      .first<DbSelection & { game_type: string }>();

    return jsonResponse({
      round: serializeRound(round),
      selection: sel ? serializeSelection(sel) : null,
    });
  }

  const gameHistoryMatch = path.match(/^\/api\/games\/([^/]+)\/history$/);
  if (gameHistoryMatch && request.method === 'GET') {
    const auth = await authenticateRequest(request, env);
    if ('error' in auth) return auth.error;

    await processRoundLifecycle(env.DB);

    const rawType = decodeURIComponent(gameHistoryMatch[1]);
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '15', 10) || 15));
    const offset = (page - 1) * limit;

    const isFiltered = rawType !== 'all' && VALID_GAME_TYPES.has(rawType as GameType);
    const where = isFiltered ? 'WHERE gs.user_id = ? AND gr.game_type = ?' : 'WHERE gs.user_id = ?';
    const binds = isFiltered ? [auth.user.id, rawType] : [auth.user.id];

    const countRow = await env.DB.prepare(
      `SELECT COUNT(*) as total FROM game_selections gs
       JOIN game_rounds gr ON gr.id = gs.round_id ${where}`
    )
      .bind(...binds)
      .first<{ total: number }>();

    const rows = await env.DB.prepare(
      `SELECT gs.*, gr.game_type, gr.result_number, gr.result_colour, gr.result_size
       FROM game_selections gs
       JOIN game_rounds gr ON gr.id = gs.round_id
       ${where}
       ORDER BY gs.created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...binds, limit, offset)
      .all<
        DbSelection & {
          game_type: string;
          result_number: number | null;
          result_colour: string | null;
          result_size: string | null;
        }
      >();

    const total = countRow?.total || 0;
    return jsonResponse({
      selections: (rows.results || []).map(serializeSelection),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  }

  return null;
}
