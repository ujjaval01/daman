-- Provably Fair Commitments, Player Client Seeds, Config Versioning, and Hash-Chained Audit Logs

ALTER TABLE users ADD COLUMN client_seed TEXT;

CREATE TABLE IF NOT EXISTS provably_fair_commitments (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  game_type TEXT NOT NULL,
  stake_amount INTEGER NOT NULL DEFAULT 10,
  server_seed TEXT NOT NULL,
  client_seed TEXT NOT NULL,
  nonce INTEGER NOT NULL,
  commitment_hash TEXT UNIQUE NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  revealed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_pf_commit_hash
  ON provably_fair_commitments(commitment_hash, used);

CREATE TABLE IF NOT EXISTS config_versions (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  config_json TEXT NOT NULL,
  changed_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  change_reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_config_versions_ver
  ON config_versions(version DESC);

ALTER TABLE admin_audit_logs ADD COLUMN commitment_hash TEXT;
ALTER TABLE admin_audit_logs ADD COLUMN parent_hash TEXT;
