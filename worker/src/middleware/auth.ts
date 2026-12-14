import type { DbUser, Env } from '../types';
import { verifyJwt } from '../utils/crypto';
import { errorResponse, parseCookies } from '../utils/http';

export function getJwtSecret(env: Env): string {
  if (env.JWT_SECRET && env.JWT_SECRET.length >= 16) {
    return env.JWT_SECRET;
  }
  if (env.ENVIRONMENT === 'production') {
    throw new Error('JWT_SECRET must be configured in production');
  }
  return 'aurexplay-local-dev-secret-change-in-prod-2026';
}

export async function authenticateRequest(
  request: Request,
  env: Env
): Promise<{ user: DbUser } | { error: Response }> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  let token = cookies['aurex_session'];

  if (!token) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
  }

  if (!token) {
    return { error: errorResponse('Authentication required', 401, 'UNAUTHORIZED') };
  }

  const payload = await verifyJwt(token, getJwtSecret(env));
  if (!payload) {
    return { error: errorResponse('Invalid or expired session', 401, 'SESSION_EXPIRED') };
  }

  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(payload.sub)
    .first<DbUser>();

  if (!user) {
    return { error: errorResponse('Account not found', 401, 'UNAUTHORIZED') };
  }

  if (user.status === 'suspended') {
    return {
      error: errorResponse(
        'Your account has been suspended. Please contact support.',
        403,
        'ACCOUNT_SUSPENDED'
      ),
    };
  }

  return { user };
}

export async function requireAdmin(
  request: Request,
  env: Env
): Promise<{ user: DbUser } | { error: Response }> {
  const auth = await authenticateRequest(request, env);
  if ('error' in auth) return auth;

  if (auth.user.role !== 'admin') {
    return { error: errorResponse('Admin privileges required', 403, 'FORBIDDEN') };
  }

  return auth;
}

export function sanitizeUser(u: DbUser) {
  return {
    id: u.id,
    username: u.username,
    avatar: u.avatar,
    totalScore: u.total_score,
    gamesPlayed: u.games_played,
    correctPredictions: u.correct_predictions,
    streak: u.streak,
    role: u.role,
    status: u.status,
    clientSeed: u.client_seed || undefined,
    createdAt: u.created_at,
  };
}
