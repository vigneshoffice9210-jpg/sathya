-- Form builder: forms made in Admin → Forms, and what visitors send through them.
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
  KEY idx_fsub_status (status, form_id),
  KEY idx_fsub_ip (ip, created_at),
  CONSTRAINT fk_fsub_form FOREIGN KEY (form_id) REFERENCES forms (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
