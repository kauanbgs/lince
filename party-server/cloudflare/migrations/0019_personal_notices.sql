-- A notice for a single player; without user_id it is for everyone.
ALTER TABLE notices ADD COLUMN user_id TEXT REFERENCES users(id) ON DELETE CASCADE;
