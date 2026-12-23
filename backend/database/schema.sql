-- =========================================================
-- Sathya Infosystems – MySQL / MariaDB schema
-- Import in phpMyAdmin, or run:  npm run db:setup
-- Requires MySQL 5.7+ or MariaDB 10.3+ (utf8mb4)
-- =========================================================

CREATE DATABASE IF NOT EXISTS `sathya_infosystems`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `sathya_infosystems`;

-- ---------- Admin users ----------
CREATE TABLE IF NOT EXISTS admins (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(190) NOT NULL,
  password_hash  VARCHAR(100) NOT NULL,
  totp_secret         VARCHAR(255) NULL,           -- two-step sign-in: encrypted authenticator secret (NULL = not set up yet)
  totp_pending_secret VARCHAR(255) NULL,           -- shown as a QR code until the first code is confirmed
  totp_enabled_at     DATETIME NULL,
  totp_last_step      BIGINT UNSIGNED NOT NULL DEFAULT 0, -- each code works only once
  role           ENUM('administrator','editor','seo') NOT NULL DEFAULT 'editor',
  is_active      TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at  DATETIME NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- One-time recovery codes for two-step sign-in (only hashes stored) ----------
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

-- ---------- Admin sessions (only a SHA-256 hash of the token is stored) ----------
CREATE TABLE IF NOT EXISTS admin_sessions (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    INT UNSIGNED NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  ip          VARCHAR(45) NULL,
  user_agent  VARCHAR(255) NULL,
  expires_at  DATETIME NOT NULL,
  last_seen_at DATETIME NULL,          -- for the inactivity timeout
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token_hash),
  KEY idx_sessions_admin (admin_id),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Login attempts (brute-force protection) ----------
CREATE TABLE IF NOT EXISTS login_attempts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email       VARCHAR(190) NOT NULL,
  ip          VARCHAR(45) NOT NULL,
  success     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts_ip (ip, created_at),
  KEY idx_attempts_email (email, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Service categories ----------
CREATE TABLE IF NOT EXISTS service_categories (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(120) NOT NULL,
  name              VARCHAR(120) NOT NULL,
  icon              VARCHAR(30) NOT NULL DEFAULT 'code',
  description       VARCHAR(500) NOT NULL DEFAULT '',
  intro             TEXT NULL,
  image_url         VARCHAR(500) NULL,
  sort_order        INT NOT NULL DEFAULT 0,
  meta_title        VARCHAR(160) NULL,
  meta_description  VARCHAR(300) NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Services ----------
CREATE TABLE IF NOT EXISTS services (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id       INT UNSIGNED NOT NULL,
  slug              VARCHAR(120) NOT NULL,
  title             VARCHAR(160) NOT NULL,
  summary           VARCHAR(500) NOT NULL DEFAULT '',
  content           TEXT NULL,          -- paragraphs separated by blank lines
  features          TEXT NULL,          -- one feature per line
  image_url         VARCHAR(500) NULL,
  sort_order        INT NOT NULL DEFAULT 0,
  is_published      TINYINT(1) NOT NULL DEFAULT 1,
  meta_title        VARCHAR(160) NULL,
  meta_description  VARCHAR(300) NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_services_category_slug (category_id, slug),
  KEY idx_services_listing (category_id, is_published, sort_order),
  CONSTRAINT fk_services_category FOREIGN KEY (category_id) REFERENCES service_categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Contact enquiries ----------
CREATE TABLE IF NOT EXISTS enquiries (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(190) NOT NULL,
  phone       VARCHAR(30) NOT NULL,
  service     VARCHAR(160) NOT NULL,
  budget      VARCHAR(60) NULL,
  message     TEXT NOT NULL,
  status      ENUM('new','in_progress','closed','spam') NOT NULL DEFAULT 'new',
  notes       TEXT NULL,               -- internal notes by the admin team
  ip          VARCHAR(45) NULL,
  user_agent  VARCHAR(255) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_enquiries_status (status, created_at),
  KEY idx_enquiries_created (created_at),
  KEY idx_enquiries_ip (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Newsletter subscribers ----------
CREATE TABLE IF NOT EXISTS subscribers (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email       VARCHAR(190) NOT NULL,
  status      ENUM('subscribed','unsubscribed') NOT NULL DEFAULT 'subscribed',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscribers_email (email),
  KEY idx_subscribers_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Site settings (logo, contact details, menus, header/footer, social links, stats) ----------
CREATE TABLE IF NOT EXISTS settings (
  setting_key    VARCHAR(60) NOT NULL,
  setting_value  TEXT NOT NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Editable page content (hero text + SEO for the fixed pages) ----------
CREATE TABLE IF NOT EXISTS pages (
  page_key          VARCHAR(40) NOT NULL,      -- home, about, services, process, why-us, contact, blog
  eyebrow           VARCHAR(80) NOT NULL DEFAULT '',
  title             VARCHAR(200) NOT NULL DEFAULT '',
  lead              VARCHAR(600) NOT NULL DEFAULT '',
  meta_title        VARCHAR(160) NULL,
  meta_description  VARCHAR(300) NULL,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (page_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Blog ----------
CREATE TABLE IF NOT EXISTS blog_posts (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(160) NOT NULL,
  title             VARCHAR(200) NOT NULL,
  excerpt           VARCHAR(500) NOT NULL DEFAULT '',
  content           MEDIUMTEXT NULL,          -- simple formatting: ## headings, - lists, **bold**, [links](https://...)
  cover_image       VARCHAR(500) NULL,
  category          VARCHAR(80) NOT NULL DEFAULT 'General',
  tags              VARCHAR(300) NOT NULL DEFAULT '',
  author_id         INT UNSIGNED NULL,
  status            ENUM('draft','published') NOT NULL DEFAULT 'draft',
  published_at      DATETIME NULL,
  meta_title        VARCHAR(160) NULL,
  meta_description  VARCHAR(300) NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_posts_slug (slug),
  KEY idx_posts_listing (status, published_at),
  CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES admins (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Content revisions (every saved version of a service, category, post, page or the settings) ----------
CREATE TABLE IF NOT EXISTS content_revisions (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entity_type  VARCHAR(20) NOT NULL,          -- service | category | post | page | settings
  entity_id    VARCHAR(40) NOT NULL,          -- row id, or page key
  data         LONGTEXT NOT NULL,             -- JSON snapshot of the editable fields
  note         VARCHAR(200) NOT NULL DEFAULT '',
  admin_id     INT UNSIGNED NULL,
  admin_name   VARCHAR(100) NOT NULL DEFAULT '',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_revisions_entity (entity_type, entity_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Activity log (who did what, and when) ----------
CREATE TABLE IF NOT EXISTS activity_log (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id     INT UNSIGNED NULL,
  admin_name   VARCHAR(100) NOT NULL DEFAULT '',
  action       VARCHAR(40) NOT NULL,          -- login, create, update, delete, restore, ...
  entity_type  VARCHAR(20) NULL,
  entity_id    VARCHAR(40) NULL,
  summary      VARCHAR(300) NOT NULL DEFAULT '',
  ip           VARCHAR(45) NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_activity_created (created_at),
  KEY idx_activity_admin (admin_id, created_at),
  KEY idx_activity_entity (entity_type, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Internal team chat ----------
CREATE TABLE IF NOT EXISTS chat_messages (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  sender_id     INT UNSIGNED NOT NULL,
  recipient_id  INT UNSIGNED NULL,            -- NULL = whole-team channel, otherwise a direct message
  body          TEXT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chat_team (recipient_id, id),
  KEY idx_chat_dm (sender_id, recipient_id, id),
  CONSTRAINT fk_chat_sender FOREIGN KEY (sender_id) REFERENCES admins (id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_recipient FOREIGN KEY (recipient_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_reads (
  admin_id      INT UNSIGNED NOT NULL,
  conversation  VARCHAR(20) NOT NULL,         -- 'team' or 'u:<other admin id>'
  last_read_id  BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (admin_id, conversation),
  CONSTRAINT fk_reads_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Website live chat (visitor ↔ team) and admin presence ----------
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
  visitor_last_seen_at  DATETIME NULL,
  team_notified_at      DATETIME NULL,
  visitor_emailed_at    DATETIME NULL,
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
  KEY idx_lcm_chat_sender (chat_id, sender, id),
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

-- ---------- Forms (Admin → Forms) ----------
CREATE TABLE IF NOT EXISTS forms (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name         VARCHAR(120) NOT NULL,             -- shown in the admin
  slug         VARCHAR(80)  NOT NULL,             -- /forms/<slug>  and  [[form:<slug>]]
  title        VARCHAR(160) NOT NULL DEFAULT '',  -- heading shown above the form
  description  VARCHAR(600) NOT NULL DEFAULT '',
  fields       MEDIUMTEXT NOT NULL,               -- JSON list of fields (see lib/form-builder.js)
  settings     TEXT NOT NULL,                     -- JSON: button text, messages, emails, limits
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_forms_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS form_submissions (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  form_id     INT UNSIGNED NOT NULL,
  data        MEDIUMTEXT NOT NULL,                -- JSON [{ key, label, value }] as the form was when sent
  email       VARCHAR(190) NULL,                  -- the sender's email, if the form asks for one
  status      ENUM('new','read','archived') NOT NULL DEFAULT 'new',
  page_url    VARCHAR(300) NULL,
  ip          VARCHAR(45) NULL,
  user_agent  VARCHAR(300) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fsub_form (form_id, created_at),
  KEY idx_fsub_form_id (form_id, id),
  KEY idx_fsub_status (status, form_id),
  KEY idx_fsub_ip (ip, created_at),
  CONSTRAINT fk_fsub_form FOREIGN KEY (form_id) REFERENCES forms (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Applied migrations (see database/migrations) ----------
CREATE TABLE IF NOT EXISTS schema_migrations (
  name        VARCHAR(100) NOT NULL,
  applied_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Your own pages (Admin → Pages → New page), served at /<slug> ----------
CREATE TABLE IF NOT EXISTS custom_pages (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug              VARCHAR(120) NOT NULL,             -- /<slug>
  title             VARCHAR(200) NOT NULL,             -- main heading (H1)
  eyebrow           VARCHAR(80)  NOT NULL DEFAULT '',  -- small label above the heading
  lead              VARCHAR(600) NOT NULL DEFAULT '',  -- intro text in the banner
  content           MEDIUMTEXT NOT NULL,               -- same formatting as blog posts, [[form:slug]] allowed
  is_published      TINYINT(1) NOT NULL DEFAULT 0,
  meta_title        VARCHAR(160) NULL,
  meta_description  VARCHAR(300) NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_custom_pages_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Atomic rate limits (lib/guard.js) ----------
CREATE TABLE IF NOT EXISTS rate_limits (
  rl_key        VARCHAR(190) NOT NULL,
  window_start  INT UNSIGNED NOT NULL,
  hits          INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (rl_key, window_start),
  KEY idx_rl_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
