-- Two-step sign-in (authenticator app codes) for every admin account.
-- Each column is added only if missing (a fresh database already has them from schema.sql).
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admins' AND COLUMN_NAME = 'totp_secret');
SET @s := IF(@c = 0, 'ALTER TABLE admins ADD COLUMN totp_secret VARCHAR(255) NULL AFTER password_hash', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admins' AND COLUMN_NAME = 'totp_pending_secret');
SET @s := IF(@c = 0, 'ALTER TABLE admins ADD COLUMN totp_pending_secret VARCHAR(255) NULL AFTER totp_secret', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admins' AND COLUMN_NAME = 'totp_enabled_at');
SET @s := IF(@c = 0, 'ALTER TABLE admins ADD COLUMN totp_enabled_at DATETIME NULL AFTER totp_pending_secret', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admins' AND COLUMN_NAME = 'totp_last_step');
SET @s := IF(@c = 0, 'ALTER TABLE admins ADD COLUMN totp_last_step BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER totp_enabled_at', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;

CREATE TABLE IF NOT EXISTS admin_recovery_codes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    INT UNSIGNED NOT NULL,
  code_hash   CHAR(64) NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_recovery_code (admin_id, code_hash),
  CONSTRAINT fk_recovery_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Everyone signs in again, this time with the second step
DELETE FROM admin_sessions;
