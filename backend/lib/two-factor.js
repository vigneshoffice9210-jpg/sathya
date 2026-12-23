import crypto from "node:crypto";
import { cookies } from "next/headers";
import { query, queryOne } from "./db";
import { SESSION_COOKIE } from "./auth";
import { decryptSecret, encryptSecret, sameSignature, sign } from "./secret";
import {
  generateRecoveryCodes, generateSecret, hashRecoveryCode, looksLikeRecoveryCode, verifyCode,
} from "./totp";

// Two-step sign-in. After the right password the browser gets a short-lived, signed "half signed-in" cookie;
// a real session is only created once the authenticator code (or a recovery code) is right.
// Every admin must use it: anyone without an authenticator app set up is asked to set one up on their next sign-in.

export const PENDING_COOKIE = "sathya_2fa";
const PENDING_MINUTES = 10;

const passwordStamp = (hash) => crypto.createHash("sha256").update(`pw:${hash}`).digest("hex").slice(0, 16);
const pendingPayload = (id, exp, stamp) => `2fa:${id}:${exp}:${stamp}`;

/** Called after the password was right: remembers who is half signed in, for 10 minutes. */
export async function startPending(admin) {
  const exp = Date.now() + PENDING_MINUTES * 60_000;
  const stamp = passwordStamp(admin.password_hash);
  const value = `${admin.id}.${exp}.${stamp}.${sign(pendingPayload(admin.id, exp, stamp))}`;
  const jar = await cookies();
  jar.delete(SESSION_COOKIE); // an old, ended session mustn't get in the way of this sign-in
  jar.set(PENDING_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/adminportal",
    expires: new Date(exp),
  });
}

export async function clearPending() {
  (await cookies()).delete({ name: PENDING_COOKIE, path: "/adminportal" });
}

/**
 * The half-signed-in admin (full row), or null when there is none, it expired, was tampered with,
 * the account was disabled, or the password changed since.
 */
export async function readPending() {
  const value = (await cookies()).get(PENDING_COOKIE)?.value || "";
  const m = /^(\d{1,10})\.(\d{13})\.([a-f0-9]{16})\.([\w-]{20,64})$/.exec(value);
  if (!m) return null;
  const [, id, exp, stamp, sig] = m;
  if (!sameSignature(sig, sign(pendingPayload(id, exp, stamp))) || Number(exp) < Date.now()) return null;
  const admin = await queryOne("SELECT * FROM admins WHERE id = ? AND is_active = 1", [Number(id)]);
  if (!admin || passwordStamp(admin.password_hash) !== stamp) return null;
  return admin;
}

export const hasTwoFactor = (admin) => Boolean(admin?.totp_secret);

/* Right after setup the page must stay put to show the recovery codes (and not jump to the dashboard
   because a session now exists): a short signed marker says "setup just finished". */
const DONE_COOKIE = "sathya_2fa_done";

export async function markSetupDone(adminId) {
  const exp = Date.now() + 10 * 60_000;
  (await cookies()).set(DONE_COOKIE, `${adminId}.${exp}.${sign(`2fa-done:${adminId}:${exp}`)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/adminportal", expires: new Date(exp),
  });
}

/** True when `adminId` finished setting up two-step sign-in in this browser in the last 10 minutes. */
export async function justFinishedSetup(adminId) {
  const m = /^(\d{1,10})\.(\d{13})\.([\w-]{20,64})$/.exec((await cookies()).get(DONE_COOKIE)?.value || "");
  return Boolean(m && Number(m[1]) === adminId && Number(m[2]) > Date.now() && sameSignature(m[3], sign(`2fa-done:${m[1]}:${m[2]}`)));
}

/** Secret shown as a QR code while setting up; created once and kept until confirmed. */
export async function pendingSecret(admin) {
  const existing = admin.totp_pending_secret && decryptSecret(admin.totp_pending_secret);
  if (existing) return existing;
  const secret = generateSecret();
  await query("UPDATE admins SET totp_pending_secret = ? WHERE id = ?", [encryptSecret(secret), admin.id]);
  return secret;
}

async function replaceRecoveryCodes(adminId) {
  const codes = generateRecoveryCodes();
  await query("DELETE FROM admin_recovery_codes WHERE admin_id = ?", [adminId]);
  await query("INSERT INTO admin_recovery_codes (admin_id, code_hash) VALUES ?", [codes.map((c) => [adminId, hashRecoveryCode(c)])]);
  return codes;
}

/**
 * Checks the code from the authenticator app, or a recovery code.
 * Returns "app" | "recovery" on success, otherwise null. Each code works only once.
 */
export async function checkSecondStep(admin, input) {
  const secret = admin.totp_secret && decryptSecret(admin.totp_secret);
  if (!secret) return null;
  const step = verifyCode(secret, input, { lastStep: admin.totp_last_step });
  if (step) {
    // Conditional update: two requests with the same code at the same moment can't both succeed
    const res = await query("UPDATE admins SET totp_last_step = ? WHERE id = ? AND totp_last_step < ?", [step, admin.id, step]);
    return res.affectedRows === 1 ? "app" : null;
  }
  if (looksLikeRecoveryCode(input)) {
    const res = await query(
      "UPDATE admin_recovery_codes SET used_at = UTC_TIMESTAMP() WHERE admin_id = ? AND code_hash = ? AND used_at IS NULL",
      [admin.id, hashRecoveryCode(input)]
    );
    return res.affectedRows === 1 ? "recovery" : null;
  }
  return null;
}

/** First code after scanning the QR code: switches two-step sign-in on. Returns the new recovery codes, or null. */
export async function confirmSetup(admin, input) {
  const secret = admin.totp_pending_secret && decryptSecret(admin.totp_pending_secret);
  if (!secret) return null;
  const step = verifyCode(secret, input);
  if (!step) return null;
  const res = await query(
    `UPDATE admins SET totp_secret = totp_pending_secret, totp_pending_secret = NULL, totp_enabled_at = UTC_TIMESTAMP(), totp_last_step = ?
      WHERE id = ? AND totp_secret IS NULL AND totp_pending_secret = ?`,
    [step, admin.id, admin.totp_pending_secret]
  );
  if (res.affectedRows !== 1) return null;
  return replaceRecoveryCodes(admin.id);
}

/** New recovery codes (the old ones stop working). */
export const regenerateRecoveryCodes = (adminId) => replaceRecoveryCodes(adminId);

/** Removes the authenticator app and recovery codes: the person sets up a new phone on their next sign-in. */
export async function resetTwoFactor(adminId) {
  await query(
    "UPDATE admins SET totp_secret = NULL, totp_pending_secret = NULL, totp_enabled_at = NULL, totp_last_step = 0 WHERE id = ?",
    [adminId]
  );
  await query("DELETE FROM admin_recovery_codes WHERE admin_id = ?", [adminId]);
}

/** Status for the account and users pages. */
export async function twoFactorStatus(adminId) {
  const row = await queryOne(
    `SELECT a.totp_enabled_at,
            (SELECT COUNT(*) FROM admin_recovery_codes r WHERE r.admin_id = a.id AND r.used_at IS NULL) AS codes_left
       FROM admins a WHERE a.id = ?`,
    [adminId]
  );
  return { enabled: Boolean(row?.totp_enabled_at), enabledAt: row?.totp_enabled_at || null, codesLeft: Number(row?.codes_left || 0) };
}

