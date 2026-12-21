// Error & email log shown in Admin → Error logs.
// logEvent() never throws and never waits on the caller: a broken log must not break the page that wrote it.
import { query } from "./db";

export const LOG_LEVELS = { error: "Error", warning: "Warning", info: "Info" };
export const LOG_SOURCES = {
  email: "Email",
  form: "Contact form",
  chat: "Website chat",
  database: "Database",
  server: "Server",
  browser: "Visitor's browser",
  google: "Google",
};

const KEEP_DAYS = 90;
const MAX_DETAILS = 4000;
let lastPrune = 0;

// Never store passwords, keys or tokens, even if they appear in an error message
const SECRET_RE = /((?:pass(?:word)?|secret|token|api[_-]?key|private_key|authorization)["'\s:=]+)("[^"]*"|'[^']*'|\S+)/gi;
const scrub = (v) => String(v ?? "").replace(SECRET_RE, "$1[hidden]");

/**
 * Record something worth looking at later.
 * @param {"error"|"warning"|"info"} level
 * @param {keyof LOG_SOURCES} source
 * @param {string} message  short, human-readable
 * @param {{ details?: unknown, path?: string }} [extra]  details: technical info (Error, object or text)
 */
export async function logEvent(level, source, message, extra = {}) {
  try {
    let details = extra.details;
    if (details instanceof Error) details = [details.code && `Code: ${details.code}`, details.stack || details.message].filter(Boolean).join("\n");
    else if (details && typeof details === "object") details = JSON.stringify(details, null, 2);
    await query("INSERT INTO system_logs (level, source, message, details, path) VALUES (?, ?, ?, ?, ?)", [
      LOG_LEVELS[level] ? level : "error",
      String(source || "server").slice(0, 20),
      scrub(message).slice(0, 500) || "(no message)",
      details ? scrub(details).slice(0, MAX_DETAILS) : null,
      extra.path ? String(extra.path).slice(0, 300) : null,
    ]);
    // Keep the table small: once an hour, drop entries older than KEEP_DAYS
    if (Date.now() - lastPrune > 3600_000) {
      lastPrune = Date.now();
      await query("DELETE FROM system_logs WHERE created_at < UTC_TIMESTAMP() - INTERVAL ? DAY", [KEEP_DAYS]);
    }
  } catch (err) {
    console.error("[logs] could not write log:", err.code || err.message);
  }
}

export const logError = (source, message, extra) => logEvent("error", source, message, extra);
export const logWarning = (source, message, extra) => logEvent("warning", source, message, extra);
export const logInfo = (source, message, extra) => logEvent("info", source, message, extra);

/** Counts for the dashboard and the log page header. */
export async function logSummary() {
  try {
    const [row] = await query(
      `SELECT
         SUM(level = 'error'   AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY) AS errors_24h,
         SUM(level = 'warning' AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY) AS warnings_24h,
         SUM(source = 'email' AND level = 'info'  AND created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY) AS emails_sent_7d,
         SUM(source = 'email' AND level = 'error' AND created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY) AS emails_failed_7d
       FROM system_logs WHERE created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY`
    );
    return Object.fromEntries(Object.entries(row || {}).map(([k, v]) => [k, Number(v || 0)]));
  } catch {
    return { errors_24h: 0, warnings_24h: 0, emails_sent_7d: 0, emails_failed_7d: 0 };
  }
}

export { KEEP_DAYS };

/**
 * Errors the signed-in admin hasn't seen yet (sidebar badge). Opening Error logs stores the newest id
 * in the "logs_seen" cookie (components/admin/LogsSeen.js). Only the last 7 days count.
 */
export async function errorCount() {
  try {
    const { cookies } = await import("next/headers");
    const seen = Number.parseInt((await cookies()).get("logs_seen")?.value, 10) || 0;
    const [row] = await query(
      "SELECT COUNT(*) AS n FROM system_logs WHERE level = 'error' AND id > ? AND created_at > UTC_TIMESTAMP() - INTERVAL 7 DAY",
      [seen]
    );
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}
