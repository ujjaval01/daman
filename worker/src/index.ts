import type { Env } from './types';
import { handleAuthRoutes } from './auth/routes';
import { handleRoundRoutes } from './rounds/routes';
import { handleLeaderboardRoutes } from './leaderboard/routes';
import { handleRewardRoutes } from './rewards/routes';
import { handleAdminRoutes } from './admin/routes';
import { handleArcadeRoutes } from './arcade/routes';
import { handleProvablyFairRoutes } from './arcade/provablyFair';
import { getEngineConfig, processRoundLifecycle } from './rounds/engine';
import { errorResponse, getCorsHeaders, jsonResponse } from './utils/http';

function withCors(response: Response, corsHeaders: Record<string, string>): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders)) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/api/health') {
        await env.DB.prepare('SELECT 1').first();
        return withCors(
          jsonResponse({
            status: 'ok',
            service: 'aurexplay-api',
            database: 'connected',
            timestamp: new Date().toISOString(),
          }),
          cors
        );
      }

      // Maintenance mode check for non-admin, non-auth endpoints
      if (
        path.startsWith('/api/') &&
        !path.startsWith('/api/admin') &&
        !path.startsWith('/api/auth') &&
        path !== '/api/me'
      ) {
        const cfg = await getEngineConfig(env.DB);
        if (cfg.maintenanceMode) {
          return withCors(
            errorResponse(
              'AurexPlay is currently undergoing scheduled maintenance. Please check back shortly.',
              503,
              'MAINTENANCE_MODE'
            ),
            cors
          );
        }
      }

      const handlers = [
        () => handleAuthRoutes(request, env, path),
        () => handleRoundRoutes(request, env, path, url),
        () => handleLeaderboardRoutes(request, env, path, url),
        () => handleRewardRoutes(request, env, path),
        () => handleProvablyFairRoutes(request, env, path),
        () => handleArcadeRoutes(request, env, path),
        () => handleAdminRoutes(request, env, path, url),
      ];

      for (const run of handlers) {
        const res = await run();
        if (res) return withCors(res, cors);
      }

      return withCors(errorResponse('Endpoint not found', 404, 'NOT_FOUND'), cors);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      // Graceful free-tier D1 / rate-limit error handling
      if (message.toLowerCase().includes('limit') || message.toLowerCase().includes('quota')) {
        return withCors(
          errorResponse(
            'Service capacity temporarily reached on free tier. Please try again in a moment.',
            503,
            'CAPACITY_LIMIT'
          ),
          cors
        );
      }
      return withCors(errorResponse('An unexpected server error occurred.', 500), cors);
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    // Fallback scheduled maintenance: finalize any overdue rounds
    await processRoundLifecycle(env.DB);
  },
};
