-- RetroAchievements progress on the profile: the app sends a short summary
-- (the player's RetroAchievements name, score and the games they are working
-- on) and the profile page shows it unless the player turns it off.
ALTER TABLE users ADD COLUMN public_achievements INTEGER NOT NULL DEFAULT 1 CHECK (public_achievements IN (0, 1));
CREATE TABLE achievement_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  summary TEXT NOT NULL CHECK (length(summary) <= 16000),
  updated_at INTEGER NOT NULL
);
