import type {
  AdminActivityItem,
  AdminAuditLog,
  AdminOverview,
  DailyRewardClaim,
  GameConfigItem,
  GameRound,
  GameSelection,
  GameType,
  LeaderboardEntry,
  LeaderboardPeriod,
  PaginationMeta,
  User,
} from '../types';

import { platform } from '../platform/platform';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await platform.getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: platform.isNative ? 'omit' : 'include',
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(
      data?.error || data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code
    );
  }

  return data as T;
}

export const api = {
  // Auth
  register: async (payload: { username: string; email: string; password: string }) => {
    const res = await request<{ user: User; token?: string; message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) await platform.setAuthToken(res.token);
    return res;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: User; token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) await platform.setAuthToken(res.token);
    return res;
  },

  firebaseAuth: async (idToken: string) => {
    const res = await request<{ user: User; token?: string }>('/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    if (res.token) await platform.setAuthToken(res.token);
    return res;
  },

  logout: async () => {
    try {
      return await request<{ ok: boolean }>('/auth/logout', {
        method: 'POST',
      });
    } finally {
      await platform.setAuthToken(null);
    }
  },

  requestPasswordReset: (email: string) =>
    request<{ ok: boolean; message: string; resetTokenPreview?: string }>('/auth/reset-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  confirmPasswordReset: (payload: { token: string; newPassword: string }) =>
    request<{ ok: boolean; message: string }>('/auth/reset-confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request<{ user: User }>('/me'),

  updateProfile: (payload: { username?: string; avatar?: string }) =>
    request<{ user: User }>('/profile/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Games & Rounds
  getGames: () => request<{ games: GameConfigItem[] }>('/games'),

  getCurrentRound: (gameType: GameType = 'colour') =>
    request<{
      round: GameRound;
      userSelection: GameSelection | null;
      recentResults: GameRound[];
    }>(`/rounds/current?gameType=${encodeURIComponent(gameType)}`),

  getRoundHistory: (params?: {
    gameType?: GameType;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.gameType) qs.set('gameType', params.gameType);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{ rounds: GameRound[]; pagination: PaginationMeta }>(
      `/rounds/history?${qs.toString()}`
    );
  },

  submitSelection: (roundId: string, selectedOption: string, stakeAmount = 10) =>
    request<{ selection: GameSelection; round: GameRound; newBalance?: number }>(
      `/rounds/${encodeURIComponent(roundId)}/selection`,
      {
        method: 'POST',
        body: JSON.stringify({ selectedOption, stakeAmount }),
      }
    ),

  getRoundResult: (roundId: string) =>
    request<{ round: GameRound; selection: GameSelection | null }>(
      `/rounds/${encodeURIComponent(roundId)}/result`
    ),

  getGameHistory: (
    type: GameType | 'all',
    params?: { page?: number; limit?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{
      selections: GameSelection[];
      pagination: PaginationMeta;
    }>(`/games/${encodeURIComponent(type)}/history?${qs.toString()}`);
  },

  // Rewards
  claimDailyReward: () =>
    request<{
      claim: DailyRewardClaim;
      newBalance: number;
      message: string;
    }>('/rewards/claim', {
      method: 'POST',
    }),

  getRewardHistory: () =>
    request<{
      claimedToday: boolean;
      dailyRewardPoints: number;
      nextResetAt: string;
      claims: DailyRewardClaim[];
    }>('/rewards/history'),

  // Leaderboard
  getLeaderboard: (
    period: LeaderboardPeriod,
    params?: { page?: number; limit?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{
      entries: LeaderboardEntry[];
      currentUserRank: LeaderboardEntry | null;
      pagination: PaginationMeta;
    }>(`/leaderboard/${encodeURIComponent(period)}?${qs.toString()}`);
  },

  // Admin
  adminGetOverview: () => request<{ overview: AdminOverview }>('/admin/overview'),

  adminGetUsers: (params?: { search?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{ users: User[]; pagination: PaginationMeta }>(
      `/admin/users?${qs.toString()}`
    );
  },

  adminToggleUserStatus: (userId: string, status: 'active' | 'suspended') =>
    request<{ user: User }>('/admin/users/status', {
      method: 'POST',
      body: JSON.stringify({ userId, status }),
    }),

  adminGetRounds: (params?: { gameType?: GameType; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.gameType) qs.set('gameType', params.gameType);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{ rounds: GameRound[]; pagination: PaginationMeta }>(
      `/admin/rounds?${qs.toString()}`
    );
  },

  adminPauseRounds: () =>
    request<{ paused: boolean }>('/admin/rounds/pause', { method: 'POST' }),

  adminResumeRounds: () =>
    request<{ paused: boolean }>('/admin/rounds/resume', { method: 'POST' }),

  adminUpdateConfig: (payload: {
    maintenanceMode?: boolean;
    dailyRewardPoints?: number;
    rewardPointsPerWin?: number;
    roundDurationSec?: number;
    selectionWindowSec?: number;
  }) =>
    request<{ ok: boolean }>('/admin/config/update', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminGetAuditLogs: (params?: { page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{ logs: AdminAuditLog[]; pagination: PaginationMeta }>(
      `/admin/audit-logs?${qs.toString()}`
    );
  },

  adminGetActivity: (params?: { gameType?: GameType; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.gameType) qs.set('gameType', params.gameType);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return request<{
      activePlayersLast15m: number;
      items: AdminActivityItem[];
      pagination: PaginationMeta;
    }>(`/admin/activity?${qs.toString()}`);
  },

  adminAdjustCoins: (userId: string, delta: number) =>
    request<{ ok: boolean; newBalance: number }>('/admin/users/adjust-coins', {
      method: 'POST',
      body: JSON.stringify({ userId, delta }),
    }),

  adminSetQaOutcomeMode: (mode: 'fair' | 'force_win' | 'force_lose') =>
    request<{ ok: boolean; mode: string }>('/admin/qa/outcome-mode', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  adminSeedQaUsers: () =>
    request<{ ok: boolean; seeded: number }>('/admin/qa/seed-users', {
      method: 'POST',
    }),

  adminClearQaUsers: () =>
    request<{ ok: boolean }>('/admin/qa/clear-users', {
      method: 'POST',
    }),
};
