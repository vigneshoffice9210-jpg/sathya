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
