-- habits: add columns introduced after initial migration
ALTER TABLE habits ADD COLUMN icon TEXT;
ALTER TABLE habits ADD COLUMN description TEXT;
ALTER TABLE habits ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
ALTER TABLE habits ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';

-- tasks: add columns required for tags and subtasks
ALTER TABLE tasks ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE tasks ADD COLUMN parent_task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE;
