// Brings an existing database up to date (new tables + migrations) without touching your content.
// Run: npm run db:migrate
import fs from "node:fs";
import mysql from "mysql2/promise";
import { dbConfig } from "./env.mjs";
import { runMigrations } from "./migrations.mjs";

let conn;
try {
  conn = await mysql.createConnection({ ...dbConfig, multipleStatements: true, charset: "utf8mb4" });
} catch (err) {
  console.error(`\n✗ Could not connect to MySQL: ${err.code || err.message}\n  Start MySQL and check DB_* values in backend/.env.\n`);
  process.exit(1);
}
const schema = fs
  .readFileSync(new URL("../database/schema.sql", import.meta.url), "utf8")
  .replaceAll("`sathya_infosystems`", `\`${dbConfig.database.replace(/`/g, "")}\``);
await conn.query(schema); // CREATE TABLE IF NOT EXISTS – adds only missing tables
const applied = await runMigrations(conn);
console.log(applied.length ? `✓ Applied: ${applied.join(", ")}` : "✓ Database already up to date");
await conn.query(
  fs.readFileSync(new URL("../database/seed.sql", import.meta.url), "utf8").replaceAll("`sathya_infosystems`", `\`${dbConfig.database.replace(/`/g, "")}\``)
);
console.log("✓ Default content added where missing (existing content kept)");
await conn.end();
