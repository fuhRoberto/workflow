-- Phase 5: icons for habits, tags + subtasks for tasks, colors for events
ALTER TABLE habits ADD COLUMN icon TEXT DEFAULT NULL;

ALTER TABLE tasks ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE tasks ADD COLUMN parent_task_id TEXT DEFAULT NULL REFERENCES tasks(id) ON DELETE CASCADE;

ALTER TABLE events ADD COLUMN color TEXT NOT NULL DEFAULT '#6366f1';
