CREATE TABLE IF NOT EXISTS task_column_history (
  id         TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  task_id    TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  column_id  TEXT NOT NULL,
  entered_at TEXT NOT NULL DEFAULT (datetime('now')),
  left_at    TEXT DEFAULT NULL
);
