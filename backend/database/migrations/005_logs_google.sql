-- Error & email log, and a cache for Google reports (Site Kit).
-- ---------- Error & email log (Admin → Error logs) ----------
CREATE TABLE IF NOT EXISTS system_logs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  level       ENUM('error','warning','info') NOT NULL DEFAULT 'error',
  source      VARCHAR(20) NOT NULL,             -- email, form, chat, database, server, browser, google
  message     VARCHAR(500) NOT NULL,
  details     TEXT NULL,
  path        VARCHAR(300) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_logs_created (created_at),
  KEY idx_logs_level (level, created_at),
  KEY idx_logs_source (source, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Cached Google reports (Search Console, Analytics, PageSpeed) ----------
CREATE TABLE IF NOT EXISTS integration_cache (
  cache_key   VARCHAR(120) NOT NULL,
  data        MEDIUMTEXT NOT NULL,
  fetched_at  DATETIME NOT NULL,
  PRIMARY KEY (cache_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
