-- The official Lince account (social/lince.mjs), verified badges and
-- suspended accounts.
-- Notices are kept once and shown to everyone as messages from Lince, so
-- editing or deleting one changes it for every player. publish_at is also the
-- id the apps see: read markers need ids in the order they appear.
CREATE TABLE notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 400),
  publish_at INTEGER NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  edited_at INTEGER,
  announced_at INTEGER
);
CREATE INDEX notices_waiting ON notices(publish_at) WHERE announced_at IS NULL;
ALTER TABLE users ADD COLUMN notices_read INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1));
ALTER TABLE users ADD COLUMN suspended_at INTEGER;
ALTER TABLE users ADD COLUMN suspended_reason TEXT;
