// Applies database/migrations/*.sql in name order, once each (tracked in schema_migrations).
import fs from "node:fs";

const DIR = new URL("../database/migrations/", import.meta.url);

export async function runMigrations(conn) {
  await conn.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) NOT NULL PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
  );
  const [rows] = await conn.query("SELECT name FROM schema_migrations");
  const done = new Set(rows.map((r) => r.name));
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
  const applied = [];
  for (const file of files) {
    if (done.has(file)) continue;
    await conn.query(fs.readFileSync(new URL(file, DIR), "utf8"));
    await conn.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
    applied.push(file);
  }
  return applied;
}
