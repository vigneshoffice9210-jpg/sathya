// Creates (or resets the password of) an admin user.
// Usage: npm run create-admin -- --name "Your Name" --email you@company.com --password "secret123456" [--role administrator|editor|seo]
import readline from "node:readline/promises";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { dbConfig } from "./env.mjs";
import { EMAIL_RE, validatePassword } from "../src/lib/validation.js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (key, label) => args[key] || (await rl.question(`${label}: `)).trim();

const name = await ask("name", "Full name");
const email = (await ask("email", "Email")).toLowerCase();
const password = await ask("password", "Password (min 10 chars, letters + numbers)");
const role = ["editor", "seo"].includes(args.role) ? args.role : "administrator";
rl.close();

if (!name || !EMAIL_RE.test(email)) {
  console.error("✗ Please provide a name and a valid email.");
  process.exit(1);
}
const pwError = validatePassword(password);
if (pwError) {
  console.error(`✗ ${pwError}`);
  process.exit(1);
}

const conn = await mysql.createConnection(dbConfig);
const hash = await bcrypt.hash(password, 12);
await conn.query(
  `INSERT INTO admins (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)
   ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash), role = VALUES(role), is_active = 1`,
  [name, email, hash, role]
);
await conn.end();
console.log(`✓ Admin "${email}" (${role}) is ready. Sign in at /admin/login`);
