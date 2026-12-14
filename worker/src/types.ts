export interface Env {
  DB: D1Database;
  JWT_SECRET?: string;
  ADMIN_SEED_SECRET?: string;
  ALLOWED_ORIGIN?: string;
  ENVIRONMENT?: string;
  FIREBASE_PROJECT_ID?: string;
}

export type GameType = 'colour' | 'big-small' | 'number';
export type ColourResult = 'red' | 'green' | 'violet';
export type SizeResult = 'small' | 'big';
export type RoundStatus = 'open' | 'locked' | 'finalized' | 'paused';
export type UserRole = 'player' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface DbUser {
  id: string;
  auth_uid: string | null;
  email: string;
  password_hash: string | null;
  username: string;
  avatar: string;
  total_score: number;
  games_played: number;
  correct_predictions: number;
  streak: number;
  role: UserRole;
  status: UserStatus;
  client_seed?: string | null;
  created_at: string;
}

export interface DbRound {
  id: string;
  game_type: GameType;
  status: RoundStatus;
  start_at: string;
  selection_deadline: string;
  end_at: string;
  result_number: number | null;
  result_colour: ColourResult | null;
  result_size: SizeResult | null;
  seed_commitment: string;
  revealed_seed: string | null;
  created_at: string;
  finalized_at: string | null;
}

export interface DbSelection {
  id: string;
  round_id: string;
  user_id: string;
  selected_option: string;
  stake_amount: number;
  multiplier: number;
  awarded_points: number;
  is_correct: number | null;
  created_at: string;
}

export interface AuthContext {
  user: DbUser;
}
