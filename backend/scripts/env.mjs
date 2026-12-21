// Loads backend/.env for the CLI scripts (the website loads the same file from frontend/next.config.mjs).
import fs from "node:fs";
import { fileURLToPath } from "node:url";

for (const file of [".env.local", ".env"]) {
  const full = fileURLToPath(new URL(`../${file}`, import.meta.url));
  if (fs.existsSync(full)) {
    process.loadEnvFile(full);
    break;
  }
}

export const dbConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "sathya_infosystems",
};
