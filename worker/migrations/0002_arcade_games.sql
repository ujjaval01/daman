-- Phase 2 Arcade Games Persistence (Lucky Spin, Scratch Card, Lucky Draw, Dice, Reaction, Memory Match, Number Puzzle)

CREATE TABLE IF NOT EXISTS arcade_plays (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL CHECK (
    game_type IN (
      'lucky-spin',
      'scratch-card',
      'lucky-draw',
      'dice',
      'reaction',
      'memory-match',
      'number-puzzle'
    )
  ),
  play_date TEXT NOT NULL,
  outcome TEXT NOT NULL,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  metric_value INTEGER,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arcade_user_type_date
  ON arcade_plays(user_id, game_type, play_date);
CREATE INDEX IF NOT EXISTS idx_arcade_user_type_created
  ON arcade_plays(user_id, game_type, created_at DESC);

CREATE TABLE IF NOT EXISTS lucky_draw_entries (
  id TEXT PRIMARY KEY,
  draw_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticket_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined', 'won', 'completed')),
  points_awarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(draw_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_lucky_draw_user
  ON lucky_draw_entries(user_id, created_at DESC);
