export type GameType = 'colour' | 'big-small' | 'number';

export type ColourResult = 'red' | 'green' | 'violet';
export type SizeResult = 'small' | 'big';
export type RoundStatus = 'open' | 'locked' | 'finalized' | 'paused';
export type UserRole = 'player' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface User {
  id: string;
  username: string;
  email?: string;
  avatar: string;
  totalScore: number;
  gamesPlayed: number;
  correctPredictions: number;
  losses?: number;
  lastPlayedAt?: string | null;
  streak: number;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  /** Per-user client seed for provably fair commitments (FIN #7). */
  clientSeed?: string;
  /** Whether user is a QA/test account (FIN #8) — should be excluded from leaderboards. */
  isQaTestAccount?: boolean;
}

export interface AdminActivityItem {
  id: string;
  userId: string;
  username: string;
  email: string;
  roundId: string;
  gameType: GameType;
  roundStatus: RoundStatus;
  selectedOption: string;
  awardedPoints: number;
  isCorrect: boolean | null;
  resultNumber: number | null;
  createdAt: string;
}

export interface GameRound {
  id: string;
  gameType: GameType;
  status: RoundStatus;
  startAt: string;
  selectionDeadline: string;
  endAt: string;
  serverTime: string;
  resultNumber: number | null;
  resultColour: ColourResult | null;
  resultSize: SizeResult | null;
  seedCommitment: string;
  revealedSeed: string | null;
  finalizedAt: string | null;
}

export interface GameSelection {
  id: string;
  roundId: string;
  gameType: GameType;
  selectedOption: string;
  stakeAmount?: number;
  multiplier?: number;
  awardedPoints: number;
  isCorrect: boolean | null;
  resultNumber?: number | null;
  resultColour?: ColourResult | null;
  resultSize?: SizeResult | null;
  createdAt: string;
}

export interface DailyRewardClaim {
  id: string;
  rewardDate: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string;
  totalScore: number;
  gamesPlayed: number;
  streak?: number;
}

export type LeaderboardPeriod = 'daily' | 'weekly' | 'all-time';

export interface GameConfigItem {
  type: GameType;
  title: string;
  subtitle: string;
  description: string;
  roundDurationSec: number;
  selectionWindowSec: number;
  rewardPoints: number;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  totalGamesPlayed: number;
  totalCorrectPredictions: number;
  accuracyRate: number;
  maintenanceMode: boolean;
  roundsPaused: boolean;
  dailyRewardPoints: number;
  rewardPointsPerWin: number;
  roundDurationSec: number;
  selectionWindowSec: number;
  qaOutcomeMode?: 'fair' | 'force_win' | 'force_lose';
  recentActivity: Array<{
    date: string;
    games: number;
    correct: number;
  }>;
}

export interface AdminAuditLog {
  id: string;
  adminId: string;
  adminUsername?: string;
  action: string;
  targetId: string | null;
  details: string | null;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
