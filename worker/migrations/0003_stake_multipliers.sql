-- Add stake_amount and multiplier tracking for win/lose virtual-coin gameplay

ALTER TABLE game_selections ADD COLUMN stake_amount INTEGER NOT NULL DEFAULT 10;
ALTER TABLE game_selections ADD COLUMN multiplier REAL NOT NULL DEFAULT 0;

ALTER TABLE arcade_plays ADD COLUMN stake_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE arcade_plays ADD COLUMN multiplier REAL NOT NULL DEFAULT 0;

ALTER TABLE lucky_draw_entries ADD COLUMN stake_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lucky_draw_entries ADD COLUMN multiplier REAL NOT NULL DEFAULT 0;
