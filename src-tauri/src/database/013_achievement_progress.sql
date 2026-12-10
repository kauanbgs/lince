-- The last progress seen on each game's achievement set, so the Achievements
-- page opens at once instead of asking RetroAchievements about every game.
-- Rows belong to the account that saw them; another account refreshes them.
CREATE TABLE IF NOT EXISTS achievement_progress (
  library_item_id TEXT PRIMARY KEY REFERENCES library_items(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  game_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  icon_url TEXT NOT NULL,
  total INTEGER NOT NULL,
  unlocked INTEGER NOT NULL,
  unlocked_hardcore INTEGER NOT NULL,
  points INTEGER NOT NULL,
  earned_points INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO schema_migrations VALUES (13, datetime('now'));
