-- Session inactivity timeout: remember when each session was last used.
-- Adds the column only if it is missing (works on MySQL 5.7/8 and MariaDB, fresh or existing databases).
SET @has_col := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin_sessions' AND COLUMN_NAME = 'last_seen_at');
SET @ddl := IF(@has_col = 0, 'ALTER TABLE admin_sessions ADD COLUMN last_seen_at DATETIME NULL AFTER expires_at', 'SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
UPDATE admin_sessions SET last_seen_at = created_at WHERE last_seen_at IS NULL;
