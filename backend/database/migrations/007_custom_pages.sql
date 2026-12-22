-- Pages created in Admin → Pages → New page, served at /<slug>.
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
