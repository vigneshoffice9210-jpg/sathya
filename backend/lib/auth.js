import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { DatabaseUnavailableError, dbProblem, query, queryOne } from "./db";
import { can } from "./permissions";

export const SESSION_COOKIE = "sathya_admin";
const SESSION_DAYS = 7; //                 absolute limit: sign in again after a week at the latest
// Signed out automatically after this many hours without using the admin (an open admin tab keeps the session alive).
export const SESSION_IDLE_HOURS = Math.min(168, Math.max(1, Number(process.env.SESSION_IDLE_HOURS) || 8));
const TOUCH_EVERY_SECONDS = 120;
const BCRYPT_ROUNDS = 12;

// Brute-force protection: max failed logins per window
const MAX_FAILS_PER_IP = 10; //             any accounts, from one address
const MAX_FAILS_PER_EMAIL_IP = 5; //        one account, from one address
// One account from many addresses: high enough that a stranger can't lock the real admin out
// with a few wrong passwords, low enough to stop a distributed password-guessing run
const MAX_FAILS_PER_EMAIL = 30;
const FAIL_WINDOW_MINUTES = 15;

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

export const hashPassword = (pw) => bcrypt.hash(pw, BCRYPT_ROUNDS);
export const verifyPassword = (pw, hash) => bcrypt.compare(pw, hash);

// A real hash for a random password, compared against when the email doesn't exist,
// so response time doesn't reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), BCRYPT_ROUNDS);

/** True if this IP or email has too many recent failed attempts. */
export async function isLoginThrottled(email, ip) {
  const row = await queryOne(
    `SELECT
       SUM(ip = ?) AS ip_fails,
       SUM(email = ?) AS email_fails,
       SUM(email = ? AND ip = ?) AS pair_fails
     FROM login_attempts
     WHERE success = 0 AND created_at > (UTC_TIMESTAMP() - INTERVAL ? MINUTE) AND (ip = ? OR email = ?)`,
    [ip, email, email, ip, FAIL_WINDOW_MINUTES, ip, email]
  );
  return (
    Number(row?.ip_fails || 0) >= MAX_FAILS_PER_IP ||
    Number(row?.pair_fails || 0) >= MAX_FAILS_PER_EMAIL_IP ||
    Number(row?.email_fails || 0) >= MAX_FAILS_PER_EMAIL
  );
}

export async function recordLoginAttempt(email, ip, success) {
  await query("INSERT INTO login_attempts (email, ip, success, created_at) VALUES (?, ?, ?, UTC_TIMESTAMP())", [
    email.slice(0, 190),
    ip,
    success ? 1 : 0,
  ]);
}

/** Checks credentials. Returns the admin row on success, otherwise null. */
export async function authenticate(email, password) {
  const admin = await queryOne("SELECT * FROM admins WHERE email = ? LIMIT 1", [email]);
  const ok = await verifyPassword(password, admin?.password_hash || DUMMY_HASH);
  if (!admin || !ok || !admin.is_active) return null;
  return admin;
}

export async function createSession(adminId, { ip, userAgent }) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  // Housekeeping: drop expired sessions and old login attempts
  await query(
    "DELETE FROM admin_sessions WHERE expires_at < UTC_TIMESTAMP() OR COALESCE(last_seen_at, created_at) < UTC_TIMESTAMP() - INTERVAL ? HOUR",
    [SESSION_IDLE_HOURS]
  );
  await query("DELETE FROM login_attempts WHERE created_at < (UTC_TIMESTAMP() - INTERVAL 30 DAY)");

  await query(
    "INSERT INTO admin_sessions (admin_id, token_hash, ip, user_agent, expires_at, last_seen_at, created_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())",
    [adminId, sha256(token), ip, userAgent, expires]
  );
  await query("UPDATE admins SET last_login_at = UTC_TIMESTAMP() WHERE id = ?", [adminId]);

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  // Remove the cookie even if the database is unreachable (the stored session then simply expires)
  if (token) await query("DELETE FROM admin_sessions WHERE token_hash = ?", [sha256(token)]).catch((err) => console.error("[auth] sign-out cleanup failed:", err.code || err.message));
  jar.delete(SESSION_COOKIE);
}

/** The signed-in admin for this request, or null. Cached per request. */
export const getCurrentAdmin = cache(async () => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const row = await queryOne(
      `SELECT a.id, a.name, a.email, a.role, s.id AS session_id,
              TIMESTAMPDIFF(SECOND, COALESCE(s.last_seen_at, s.created_at), UTC_TIMESTAMP()) AS idle_seconds
       FROM admin_sessions s JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND a.is_active = 1
         AND COALESCE(s.last_seen_at, s.created_at) > UTC_TIMESTAMP() - INTERVAL ? HOUR
       LIMIT 1`,
      [sha256(token), SESSION_IDLE_HOURS]
    );
    if (!row) return null;
    // Sliding inactivity window: record use at most every couple of minutes
    if (Number(row.idle_seconds) > TOUCH_EVERY_SECONDS) {
      await query("UPDATE admin_sessions SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?", [row.session_id]).catch(() => {});
    }
    const { idle_seconds, session_id, ...admin } = row;
    return { ...admin, sessionId: session_id };
  } catch (err) {
    console.error("[auth] session lookup failed:", err.code || err.message);
    // A database outage is not the same as being signed out: say so instead of showing "session expired"
    const kind = dbProblem(err);
    if (kind) throw new DatabaseUnavailableError(kind, err);
    return null;
  }
});

/**
 * Use at the top of every admin page AND every admin server action.
 * Redirects to the login page when signed out. `perm` (see lib/permissions.js) restricts by role.
 */
export async function requireAdmin({ perm } = {}) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) redirect(`/adminportal?db=${err.kind}`);
    throw err;
  }
  if (!admin) {
    // A cookie without a valid session means it timed out, was signed out elsewhere or the account was disabled
    const hadSession = (await cookies()).has(SESSION_COOKIE);
    redirect(hadSession ? "/adminportal?expired=1" : "/adminportal");
  }
  if (perm && !can(admin, perm)) redirect("/adminportal?denied=1");
  return admin;
}

/** This admin's signed-in devices, newest first. */
export async function listSessions(adminId) {
  return query(
    `SELECT id, ip, user_agent, created_at, COALESCE(last_seen_at, created_at) AS last_seen_at
       FROM admin_sessions
      WHERE admin_id = ? AND expires_at > UTC_TIMESTAMP() AND COALESCE(last_seen_at, created_at) > UTC_TIMESTAMP() - INTERVAL ? HOUR
      ORDER BY last_seen_at DESC LIMIT 20`,
    [adminId, SESSION_IDLE_HOURS]
  );
}

/** Ends one session, only if it belongs to this admin. */
export async function revokeSession(adminId, sessionId) {
  const res = await query("DELETE FROM admin_sessions WHERE id = ? AND admin_id = ?", [sessionId, adminId]);
  return res.affectedRows > 0;
}

/** Ends every session of an admin (used after password change / deactivation). */
export async function revokeSessions(adminId, { exceptCurrent = false } = {}) {
  if (exceptCurrent) {
    const jar = await cookies();
    const token = jar.get(SESSION_COOKIE)?.value;
    await query("DELETE FROM admin_sessions WHERE admin_id = ? AND token_hash <> ?", [adminId, sha256(token || "")]);
  } else {
    await query("DELETE FROM admin_sessions WHERE admin_id = ?", [adminId]);
  }
}
