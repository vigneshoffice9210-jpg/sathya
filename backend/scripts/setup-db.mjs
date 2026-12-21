// Creates the database, tables and default content.  Run: npm run db:setup
import fs from "node:fs";
import mysql from "mysql2/promise";
import { dbConfig } from "./env.mjs";
import { runMigrations } from "./migrations.mjs";

const read = (file) =>
  fs
    .readFileSync(new URL(`../database/${file}`, import.meta.url), "utf8")
    // honour a custom DB_NAME from backend/.env
    .replaceAll("`sathya_infosystems`", `\`${dbConfig.database.replace(/`/g, "")}\``);

const { database, ...server } = dbConfig;
let conn;
try {
  conn = await mysql.createConnection({ ...server, multipleStatements: true, charset: "utf8mb4" });
} catch (err) {
  console.error(`\n✗ Could not connect to MySQL at ${server.host}:${server.port} as "${server.user}".`);
  console.error(`  ${err.code || err.message}`);
  console.error("  Start MySQL (e.g. from the XAMPP control panel) and check DB_* values in backend/.env.\n");
  process.exit(1);
}

await conn.query(read("schema.sql"));
console.log(`✓ Database "${database}" and tables ready`);
await conn.query("USE " + mysql.escapeId(database));
await runMigrations(conn);
await conn.query(read("seed.sql"));
const [[{ services }]] = await conn.query("SELECT COUNT(*) AS services FROM services");
const [[{ admins }]] = await conn.query("SELECT COUNT(*) AS admins FROM admins");
console.log(`✓ Default content loaded (${services} services)`);
await conn.end();

if (admins === 0) {
  console.log("\nNext step – create your first admin login:");
  console.log('  npm run create-admin -- --name "Your Name" --email you@company.com --password "a-strong-password1"\n');
}
