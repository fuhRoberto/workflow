-- Phase 6: habits description + position + tags, notes table
ALTER TABLE habits ADD COLUMN description TEXT DEFAULT NULL;
ALTER TABLE habits ADD COLUMN position INTEGER DEFAULT 0;
ALTER TABLE habits ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS notes (
  id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  title      TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  tags       TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
