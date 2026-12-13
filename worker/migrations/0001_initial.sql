-- AurexPlay Initial D1 Schema Migration
-- Strictly Free-to-Play Virtual Entertainment Coins

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  auth_uid TEXT UNIQUE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  username TEXT UNIQUE NOT NULL,
  avatar TEXT NOT NULL DEFAULT 'prism-gold',
  total_score INTEGER NOT NULL DEFAULT 100,
  games_played INTEGER NOT NULL DEFAULT 0,
  correct_predictions INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_total_score ON users(total_score DESC);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);

CREATE TABLE IF NOT EXISTS game_rounds (
  id TEXT PRIMARY KEY,
  game_type TEXT NOT NULL CHECK (game_type IN ('colour', 'big-small', 'number')),
  status TEXT NOT NULL CHECK (status IN ('open', 'locked', 'finalized', 'paused')),
  start_at TEXT NOT NULL,
  selection_deadline TEXT NOT NULL,
  end_at TEXT NOT NULL,
  result_number INTEGER,
  result_colour TEXT CHECK (result_colour IS NULL OR result_colour IN ('red', 'green', 'violet')),
  result_size TEXT CHECK (result_size IS NULL OR result_size IN ('small', 'big')),
  seed_commitment TEXT NOT NULL,
  revealed_seed TEXT,
  created_at TEXT NOT NULL,
  finalized_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_rounds_type_status ON game_rounds(game_type, status);
CREATE INDEX IF NOT EXISTS idx_rounds_end_at ON game_rounds(end_at DESC);

CREATE TABLE IF NOT EXISTS round_secrets (
  round_id TEXT PRIMARY KEY REFERENCES game_rounds(id) ON DELETE CASCADE,
  secret_seed TEXT NOT NULL,
  secret_number INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS game_selections (
  id TEXT PRIMARY KEY,
  round_id TEXT NOT NULL REFERENCES game_rounds(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  selected_option TEXT NOT NULL,
  awarded_points INTEGER NOT NULL DEFAULT 0,
  is_correct INTEGER,
  created_at TEXT NOT NULL,
  UNIQUE(round_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_selections_user_created ON game_selections(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_selections_round ON game_selections(round_id);

CREATE TABLE IF NOT EXISTS score_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  round_id TEXT REFERENCES game_rounds(id) ON DELETE SET NULL,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN ('starter_bonus', 'round_win', 'daily_reward', 'admin_adjustment')
  ),
  points INTEGER NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ledger_user ON score_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS daily_rewards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_date TEXT NOT NULL,
  points_awarded INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, reward_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_rewards_user_date ON daily_rewards(user_id, reward_date DESC);

CREATE TABLE IF NOT EXISTS leaderboard_stats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly', 'all-time')),
  period_key TEXT NOT NULL,
  total_score INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, period_type, period_key)
);

CREATE INDEX IF NOT EXISTS idx_lb_period_score ON leaderboard_stats(period_type, period_key, total_score DESC);

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_id TEXT,
  details TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at DESC);

-- Default Configuration Seed
INSERT OR IGNORE INTO app_config (key, value, updated_at) VALUES
  ('maintenance_mode', 'false', datetime('now')),
  ('rounds_paused', 'false', datetime('now')),
  ('round_duration_sec', '60', datetime('now')),
  ('selection_window_sec', '45', datetime('now')),
  ('reward_points_per_win', '10', datetime('now')),
  ('daily_reward_points', '50', datetime('now'));
