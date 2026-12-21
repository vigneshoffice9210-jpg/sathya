-- Website chat emails: when the visitor was last on the site, and when we last emailed the team / the visitor
-- (keeps notifications to at most one every few minutes per chat). Adds each column only if missing.
SET @t := 'live_chats';
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = 'visitor_last_seen_at');
SET @s := IF(@c = 0, 'ALTER TABLE live_chats ADD COLUMN visitor_last_seen_at DATETIME NULL', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = 'team_notified_at');
SET @s := IF(@c = 0, 'ALTER TABLE live_chats ADD COLUMN team_notified_at DATETIME NULL', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @t AND COLUMN_NAME = 'visitor_emailed_at');
SET @s := IF(@c = 0, 'ALTER TABLE live_chats ADD COLUMN visitor_emailed_at DATETIME NULL', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
