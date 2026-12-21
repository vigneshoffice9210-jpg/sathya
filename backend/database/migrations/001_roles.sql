-- Roles: admin/editor  →  administrator/editor/seo  (safe on a fresh database too)
ALTER TABLE admins MODIFY role ENUM('admin','administrator','editor','seo') NOT NULL DEFAULT 'editor';
UPDATE admins SET role = 'administrator' WHERE role = 'admin';
ALTER TABLE admins MODIFY role ENUM('administrator','editor','seo') NOT NULL DEFAULT 'editor';
