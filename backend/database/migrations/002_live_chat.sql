-- Website live chat (visitor ↔ team) and admin presence ("team online" indicator).
-- Safe on a fresh database too: every statement uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS live_chats (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash            CHAR(64) NOT NULL,
  visitor_name          VARCHAR(100) NOT NULL,
  visitor_email         VARCHAR(190) NOT NULL,
  visitor_phone         VARCHAR(30) NULL,
  status                ENUM('open','closed') NOT NULL DEFAULT 'open',
  page_url              VARCHAR(300) NULL,
  ip                    VARCHAR(45) NULL,
  user_agent            VARCHAR(255) NULL,
  admin_last_read_id    INT UNSIGNED NOT NULL DEFAULT 0,
  visitor_last_read_id  INT UNSIGNED NOT NULL DEFAULT 0,
  enquiry_id            INT UNSIGNED NULL,
  created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_message_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at             DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_live_token (token_hash),
  KEY idx_live_status (status, last_message_at),
  KEY idx_live_ip (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS live_chat_messages (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  chat_id     INT UNSIGNED NOT NULL,
  sender      ENUM('visitor','admin','bot') NOT NULL,
  admin_id    INT UNSIGNED NULL,
  body        TEXT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lcm_chat (chat_id, id),
  KEY idx_lcm_admin (admin_id),
  CONSTRAINT fk_lcm_chat FOREIGN KEY (chat_id) REFERENCES live_chats (id) ON DELETE CASCADE,
  CONSTRAINT fk_lcm_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_presence (
  admin_id      INT UNSIGNED NOT NULL,
  last_seen_at  DATETIME NOT NULL,
  PRIMARY KEY (admin_id),
  KEY idx_presence_seen (last_seen_at),
  CONSTRAINT fk_presence_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
