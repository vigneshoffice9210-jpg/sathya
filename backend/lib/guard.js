import { query } from "./db";
import { sameSignature, sign } from "./secret";

// Bot protection shared by the public forms (contact, newsletter, form builder, website chat).

/* ---------- Form tokens: a signed "this form was opened at" time ---------- */

export const FORM_MIN_MS = 3000; //            humans need a few seconds to fill a form
export const FORM_MAX_MS = 24 * 3600 * 1000; // a form left open for a day must be reloaded

/** A token the browser fetches when a form appears (GET /api/form-token). */
export function formToken(now = Date.now()) {
  const t = String(now);
  return `${t}.${sign(`form:${t}`)}`;
}

/**
 * Checks a form token. "ok" | "missing" | "bad" (forged) | "fast" (sent too quickly) | "stale" (too old).
 * The time comes from the server and is signed, so a bot can't fake it.
 */
export function checkFormToken(token, now = Date.now()) {
  const m = /^(\d{10,16})\.([\w-]{20,64})$/.exec(String(token || ""));
  if (!m) return token ? "bad" : "missing";
  if (!sameSignature(m[2], sign(`form:${m[1]}`))) return "bad";
  const age = now - Number(m[1]);
  if (age < FORM_MIN_MS) return "fast";
  if (age > FORM_MAX_MS) return "stale";
  return "ok";
}

/* ---------- Rate limits: atomic counters in MySQL ---------- */

/**
 * Counts one hit for `key` in a fixed window and says whether it's within `limit`.
 * One atomic statement, so parallel requests can't all slip under the limit; shared by every server process.
 * If the database is unavailable the request is allowed (the action itself will then fail anyway).
 */
let lastPrune = 0;

export async function hit(key, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  // Once an hour per server process, drop counters whose window has long finished
  if (now - lastPrune > 3600) {
    lastPrune = now;
    pruneRateLimits().catch((err) => console.error("[guard] rate limit clean-up failed:", err.code || err.message));
  }
  const windowStart = now - (now % windowSeconds);
  try {
    const res = await query(
      `INSERT INTO rate_limits (rl_key, window_start, hits) VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE hits = LAST_INSERT_ID(hits + 1)`,
      [String(key).slice(0, 190), windowStart]
    );
    const count = res.insertId || 1; // LAST_INSERT_ID(hits + 1) on repeat hits; 0 for the first one
    return { ok: count <= limit, count, retryAfter: windowStart + windowSeconds - now };
  } catch (err) {
    console.error("[guard] rate limit check failed:", err.code || err.message);
    return { ok: true, count: 0, retryAfter: 0 };
  }
}

/** Current count for `key` in its window, without adding a hit (for limits that only count failures). */
export async function hitCount(key, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  try {
    const rows = await query("SELECT hits FROM rate_limits WHERE rl_key = ? AND window_start = ?", [String(key).slice(0, 190), now - (now % windowSeconds)]);
    return Number(rows[0]?.hits || 0);
  } catch {
    return 0;
  }
}

/** Removes counters whose window finished over two days ago (the longest window is one day). */
export function pruneRateLimits() {
  return query("DELETE FROM rate_limits WHERE window_start < UNIX_TIMESTAMP() - 2 * 86400");
}

/* ---------- Emails to addresses typed by visitors ---------- */

/** Display name safe for From/Reply-To headers: no characters that could add a second address. */
export const safeDisplayName = (name) => String(name || "").replace(/[\r\n,;:@<>"\\()[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/**
 * Site-wide cap on automatic emails sent to visitor-typed addresses (thank-you and welcome emails),
 * so even a botnet rotating addresses can't turn the site into a spam cannon.
 */
export async function allowVisitorEmail(kind) {
  const hourly = await hit("mail:visitor:hour", 40, 3600);
  const daily = await hit("mail:visitor:day", 300, 86400);
  if (!hourly.ok || !daily.ok) {
    console.warn(`[guard] visitor email (${kind}) skipped: site-wide limit reached`);
    return false;
  }
  return true;
}

/**
 * One check for public forms. Returns null when the form may be processed, otherwise what to answer:
 *   { fake: true }  – forged or missing token (a bot): reply with a fake success and do nothing
 *   { ok: false, message, renew? } – a person who was too quick, or whose page was open for over a day
 */
export function formTokenProblem(token) {
  const result = checkFormToken(token);
  if (result === "ok") return null;
  if (result === "fast") return { ok: false, message: "That was quick! Please check your details and press send again." };
  if (result === "stale") return { ok: false, message: "This page was open for a long time. Please press send again.", renew: true };
  return { fake: true };
}
