-- Atomic rate limits (lib/guard.js) and indexes for the busiest admin queries.
CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key        VARCHAR(190) NOT NULL,          -- e.g. "newsletter:ip:1.2.3.4"
  window_start  INT UNSIGNED NOT NULL,          -- unix time the window began
  hits          INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (rl_key, window_start),
  KEY idx_rl_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Each index is added only if missing (a fresh database already has them from schema.sql)
-- Unread counts in the website chat inbox, visitor chat and sidebar badge
SET @c := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'live_chat_messages' AND INDEX_NAME = 'idx_lcm_chat_sender');
SET @s := IF(@c = 0, 'ALTER TABLE live_chat_messages ADD KEY idx_lcm_chat_sender (chat_id, sender, id)', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
-- Newest-first submissions list per form
SET @c := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'form_submissions' AND INDEX_NAME = 'idx_fsub_form_id');
SET @s := IF(@c = 0, 'ALTER TABLE form_submissions ADD KEY idx_fsub_form_id (form_id, id)', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
