CREATE TABLE IF NOT EXISTS habit_categories (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6b7280',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE habits ADD COLUMN category_id TEXT REFERENCES habit_categories(id) ON DELETE SET NULL;
