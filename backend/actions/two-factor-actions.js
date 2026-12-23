"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { queryOne } from "../lib/db";
import { createSession, getCurrentAdmin, requireAdmin, revokeSessions, verifyPassword } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { requestInfo } from "../lib/request";
import { safeNext } from "../lib/format";
import { int, str } from "../lib/form";
import { can } from "../lib/permissions";
import { hit, hitCount } from "../lib/guard";
import {
  checkSecondStep, clearPending, confirmSetup, hasTwoFactor, markSetupDone, readPending, regenerateRecoveryCodes, resetTwoFactor,
} from "../lib/two-factor";

// Every exported function here is a public endpoint: each one checks who is calling.

const EXPIRED = "Your sign-in took too long. Please enter your email and password again.";
const TOO_MANY = "Too many wrong codes. Please wait 15 minutes and try again.";
const MAX_WRONG_PER_ACCOUNT = 5; // per 15 minutes
const MAX_WRONG_PER_IP = 20;
const WINDOW = 900;

/** Only wrong codes count, so signing in normally never uses up the allowance. */
const tooManyWrong = async (adminId, ip) =>
  (await hitCount(`2fa:admin:${adminId}`, WINDOW)) >= MAX_WRONG_PER_ACCOUNT || (await hitCount(`2fa:ip:${ip}`, WINDOW)) >= MAX_WRONG_PER_IP;
const countWrong = async (adminId, ip) => {
  await hit(`2fa:admin:${adminId}`, MAX_WRONG_PER_ACCOUNT, WINDOW);
  await hit(`2fa:ip:${ip}`, MAX_WRONG_PER_IP, WINDOW);
};

/**
 * Step 2 of signing in: the 6-digit code from the authenticator app (or a recovery code).
 * For someone without an app yet, the first code also switches two-step sign-in on and returns recovery codes.
 */
export async function verifyTwoFactorAction(_prev, formData) {
  const next = safeNext(str(formData, "next", 300));
  const code = str(formData, "code", 20);
  const { ip, userAgent } = await requestInfo();
  let admin;
  let destination = next;
  try {
    admin = await readPending();
    if (!admin) {
      // A second click after signing in already worked: nothing to do
      if (await getCurrentAdmin().catch(() => null)) return { ok: true, signedIn: true, next };
      return { ok: false, expired: true, message: EXPIRED };
    }
    if (!code) return { ok: false, message: "Enter the 6-digit code from your authenticator app." };

    if (await tooManyWrong(admin.id, ip)) return { ok: false, message: TOO_MANY };

    if (!hasTwoFactor(admin)) {
      const recoveryCodes = await confirmSetup(admin, code);
      if (!recoveryCodes) {
        await countWrong(admin.id, ip);
        await logActivity(admin, "login_failed", { type: "account", id: admin.id, summary: "Wrong code while setting up two-step sign-in" });
        return { ok: false, message: "That code isn't right. Check that your phone's time is set automatically, then enter the newest code." };
      }
      await clearPending();
      await createSession(admin.id, { ip, userAgent });
      await markSetupDone(admin.id);
      await logActivity(admin, "two_factor", { type: "account", id: admin.id, summary: "Turned on two-step sign-in (authenticator app)" });
      await logActivity(admin, "login", { type: "account", id: admin.id, summary: "Signed in" });
      // Shown once on the page; only their hashes are stored
      return { ok: true, recoveryCodes, next };
    }

    const method = await checkSecondStep(admin, code);
    if (!method) {
      await countWrong(admin.id, ip);
      await logActivity(admin, "login_failed", { type: "account", id: admin.id, summary: "Wrong two-step sign-in code" });
      return { ok: false, message: "That code isn't right, or it was already used. Enter the newest code from your app." };
    }
    await clearPending();
    await createSession(admin.id, { ip, userAgent });
    await logActivity(admin, "login", { type: "account", id: admin.id, summary: method === "recovery" ? "Signed in with a recovery code" : "Signed in" });
    if (method === "recovery") destination = "/adminportal/account?recovery_used=1#two-factor";
  } catch (err) {
    console.error("[2fa] verify failed:", err.code || err.message);
    return { ok: false, message: "Sign-in is unavailable right now – the database could not be reached." };
  }
  redirect(destination);
}

/** "Use a different account": forget the half-finished sign-in. */
export async function cancelTwoFactorAction() {
  await clearPending();
  redirect("/adminportal");
}

/** My account → new recovery codes. Needs a current code, so a borrowed open session isn't enough. */
export async function newRecoveryCodesAction(_prev, formData) {
  const me = await requireAdmin();
  const admin = await queryOne("SELECT * FROM admins WHERE id = ?", [me.id]);
  const { ip } = await requestInfo();
  if (await tooManyWrong(me.id, ip)) return { ok: false, message: TOO_MANY };
  if (!(await checkSecondStep(admin, str(formData, "code", 20)))) {
    await countWrong(me.id, ip);
    return { ok: false, message: "That code isn't right. Enter the newest code from your authenticator app." };
  }
  const recoveryCodes = await regenerateRecoveryCodes(me.id);
  await logActivity(me, "two_factor", { type: "account", id: me.id, summary: "Made new recovery codes" });
  revalidatePath("/adminportal/account");
  return { ok: true, message: "New recovery codes are ready. The old ones no longer work.", recoveryCodes };
}

/** My account → moving to a new phone: needs the password; then sign in again and scan a new QR code. */
export async function resetOwnTwoFactorAction(_prev, formData) {
  const me = await requireAdmin();
  const row = await queryOne("SELECT password_hash FROM admins WHERE id = ?", [me.id]);
  if (!row || !(await verifyPassword(String(formData.get("password") ?? ""), row.password_hash))) {
    return { ok: false, message: "Your password is incorrect." };
  }
  await resetTwoFactor(me.id);
  await logActivity(me, "two_factor", { type: "account", id: me.id, summary: "Removed the authenticator app (will set up a new one)" });
  await revokeSessions(me.id);
  redirect("/adminportal?reset2fa=1");
}

/** Team members → reset someone's two-step sign-in (lost phone). Administrators only. */
export async function resetUserTwoFactorAction(formData) {
  const me = await requireAdmin({ perm: "users" });
  const id = int(formData, "id");
  const user = id ? await queryOne("SELECT id, name FROM admins WHERE id = ?", [id]) : null;
  if (!user || !can(me, "users")) redirect("/adminportal/users");
  await resetTwoFactor(user.id);
  await revokeSessions(user.id);
  await logActivity(me, "two_factor", { type: "user", id: user.id, summary: `Reset two-step sign-in for ${user.name}` });
  revalidatePath(`/adminportal/users/${user.id}`);
  redirect(`/adminportal/users/${user.id}?reset2fa=1`);
}
