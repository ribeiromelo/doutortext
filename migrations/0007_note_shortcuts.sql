-- Personal aliases reference existing notes: editing a note updates its model.
CREATE TABLE note_shortcuts (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  command TEXT NOT NULL CHECK(length(command) BETWEEN 1 AND 40),
  note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id, command)
);
CREATE TRIGGER note_shortcut_insert_owner BEFORE INSERT ON note_shortcuts
WHEN NOT EXISTS(SELECT 1 FROM notes WHERE id=NEW.note_id AND user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'shortcut owner mismatch'); END;
CREATE TRIGGER note_shortcut_update_owner BEFORE UPDATE ON note_shortcuts
WHEN NOT EXISTS(SELECT 1 FROM notes WHERE id=NEW.note_id AND user_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'shortcut owner mismatch'); END;
CREATE TRIGGER note_shortcut_limit BEFORE INSERT ON note_shortcuts
WHEN NOT EXISTS(SELECT 1 FROM note_shortcuts WHERE user_id=NEW.user_id AND command=NEW.command)
AND (SELECT COUNT(*) FROM note_shortcuts WHERE user_id=NEW.user_id)>=50
BEGIN SELECT RAISE(ABORT,'shortcut limit reached'); END;
