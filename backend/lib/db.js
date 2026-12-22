import mysql from "mysql2/promise";

// One pool per server process (survives hot reloads in development).
const g = globalThis;

export const pool =
  g.__sathyaPool ??
  (g.__sathyaPool = mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "sathya_infosystems",
    waitForConnections: true,
    connectionLimit: 10,
    charset: "utf8mb4",
    timezone: "Z",
    connectTimeout: 5000,
  }));

// Store and compare every timestamp in UTC (displayed in local time by the UI).
if (!g.__sathyaPoolTz) {
  g.__sathyaPoolTz = true;
  pool.on("connection", (conn) => conn.query("SET time_zone = '+00:00'"));
}

/** Run a parameterised query and return the rows (or the result header for writes). */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

// Errors that mean "MySQL can't be reached" (not running, wrong password/database, connection dropped)
const DOWN_CODES = new Set([
  "ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "EHOSTUNREACH", "ECONNRESET", "EPIPE", "PROTOCOL_CONNECTION_LOST",
  "PROTOCOL_SEQUENCE_TIMEOUT", "ER_ACCESS_DENIED_ERROR", "ER_BAD_DB_ERROR", "ER_CON_COUNT_ERROR", "POOL_CLOSED",
]);
// Errors that mean "the code is newer than the database": run npm run db:migrate
const SCHEMA_CODES = new Set(["ER_NO_SUCH_TABLE", "ER_BAD_FIELD_ERROR"]);

/** "down" (MySQL unreachable), "schema" (database needs `npm run db:migrate`) or null. */
export function dbProblem(err) {
  const code = err?.code || err?.cause?.code;
  if (DOWN_CODES.has(code) || err?.fatal) return "down";
  if (SCHEMA_CODES.has(code)) return "schema";
  return null;
}

export const DB_MESSAGES = {
  down: "The database can't be reached. Check that MySQL is running (XAMPP Control Panel → MySQL → Start) and the DB_* values in backend/.env.",
  schema: "The database is out of date for this version of the site. Run npm run db:migrate in the backend folder.",
};

/** Thrown when the signed-in check can't run because of the database (so it isn't mistaken for "signed out"). */
export class DatabaseUnavailableError extends Error {
  constructor(kind, cause) {
    super(DB_MESSAGES[kind]);
    this.name = "DatabaseUnavailableError";
    this.kind = kind;
    this.cause = cause;
  }
}
