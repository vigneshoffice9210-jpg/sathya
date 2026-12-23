// Removes an admin's authenticator app (lost phone, no recovery codes) and signs them out everywhere.
// They scan a new QR code at their next sign-in.
// Usage: npm run reset-2fa -- --email you@company.com
import mysql from "mysql2/promise";
import { dbConfig } from "./env.mjs";

const i = process.argv.indexOf("--email");
const email = String(i > 0 ? process.argv[i + 1] || "" : "").trim().toLowerCase();
if (!email) {
  console.error("✗ Usage: npm run reset-2fa -- --email you@company.com");
  process.exit(1);
}
const conn = await mysql.createConnection(dbConfig);
const [rows] = await conn.query("SELECT id FROM admins WHERE email = ?", [email]);
if (!rows.length) {
  console.error(`✗ No admin with the email ${email}.`);
  await conn.end();
  process.exit(1);
}
const id = rows[0].id;
await conn.query("UPDATE admins SET totp_secret = NULL, totp_pending_secret = NULL, totp_enabled_at = NULL, totp_last_step = 0 WHERE id = ?", [id]);
await conn.query("DELETE FROM admin_recovery_codes WHERE admin_id = ?", [id]);
await conn.query("DELETE FROM admin_sessions WHERE admin_id = ?", [id]);
await conn.end();
console.log(`✓ Two-step sign-in reset for ${email}. Sign in at /adminportal and scan the new QR code.`);
