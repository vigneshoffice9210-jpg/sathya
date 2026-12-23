"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query, queryOne } from "../lib/db";
import { requestInfo } from "../lib/request";
import { safeNext, STATUS_LABELS } from "../lib/format";
import { int, str } from "../lib/form";
import { logActivity } from "../lib/activity";
import { ROLE_KEYS, roleLabel } from "../lib/permissions";
import { EMAIL_RE, validatePassword } from "../lib/validation";
import {
  authenticate, destroySession, getCurrentAdmin, hashPassword, isLoginThrottled,
  recordLoginAttempt, requireAdmin, revokeSession, revokeSessions, verifyPassword,
} from "../lib/auth";
import { startPending } from "../lib/two-factor";

// Every exported function here is a public endpoint: each one checks auth itself.
// Content actions (services, blog, pages, versions) live in content-actions.js,
// site settings in settings-actions.js and team chat in chat-actions.js.

/* ---------------- Auth ---------------- */

/** Signs out one of your own devices (My account → Signed-in devices). */
export async function revokeSessionAction(formData) {
  const admin = await requireAdmin();
  const id = int(formData, "session_id");
  if (id === admin.sessionId) {
    await logActivity(admin, "logout", { type: "account", id: admin.id, summary: "Signed out" });
    await destroySession();
    redirect("/adminportal");
  }
  if (id && (await revokeSession(admin.id, id))) {
    await logActivity(admin, "logout", { type: "account", id: admin.id, summary: "Signed out another device" });
  }
  revalidatePath("/adminportal/account");
  redirect("/adminportal/account?signedout=1#devices");
}

/** Signs out every device except this one. */
export async function revokeOtherSessionsAction() {
  const admin = await requireAdmin();
  await revokeSessions(admin.id, { exceptCurrent: true });
  await logActivity(admin, "logout", { type: "account", id: admin.id, summary: "Signed out all other devices" });
  revalidatePath("/adminportal/account");
  redirect("/adminportal/account?signedout=all#devices");
}

export async function loginAction(_prev, formData) {
  const email = str(formData, "email", 190).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(str(formData, "next", 300));

  if (!EMAIL_RE.test(email) || !password) {
    return { ok: false, message: "Enter your email and password.", email };
  }
  const { ip } = await requestInfo();
  try {
    if (await isLoginThrottled(email, ip)) {
      return { ok: false, message: "Too many failed attempts. Please wait 15 minutes and try again.", email };
    }
    const admin = await authenticate(email, password);
    await recordLoginAttempt(email, ip, !!admin);
    if (!admin) {
      await logActivity(null, "login_failed", { type: "account", summary: `Failed sign-in for ${email}` });
      return { ok: false, message: "That email and password don't match an active account.", email };
    }
    // Right password: step 2 (authenticator code) before a session is created
    await startPending(admin);
  } catch (err) {
    console.error("[admin] login failed:", err.code || err.message);
    return { ok: false, message: "Sign-in is unavailable right now – the database could not be reached.", email };
  }
  // Same address: with the "password was right" cookie it now shows the code step
  redirect(`/adminportal${next !== "/adminportal" ? `?next=${encodeURIComponent(next)}` : ""}`);
}

export async function logoutAction() {
  // Signing out must work even while the database is unreachable
  const admin = await getCurrentAdmin().catch(() => null);
  if (admin) await logActivity(admin, "logout", { type: "account", id: admin.id, summary: "Signed out" });
  await destroySession();
  redirect("/adminportal");
}

export async function changePasswordAction(_prev, formData) {
  const admin = await requireAdmin();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  const row = await queryOne("SELECT password_hash FROM admins WHERE id = ?", [admin.id]);
  if (!row || !(await verifyPassword(current, row.password_hash))) {
    return { ok: false, message: "Your current password is incorrect." };
  }
  const err = validatePassword(next);
  if (err) return { ok: false, message: err };
  if (next !== confirm) return { ok: false, message: "The new passwords don't match." };

  await query("UPDATE admins SET password_hash = ? WHERE id = ?", [await hashPassword(next), admin.id]);
  await revokeSessions(admin.id, { exceptCurrent: true });
  await logActivity(admin, "password", { type: "account", id: admin.id, summary: "Changed own password" });
  return { ok: true, message: "Password updated. Other devices have been signed out." };
}

export async function updateProfileAction(_prev, formData) {
  const admin = await requireAdmin();
  const name = str(formData, "name", 100);
  if (name.length < 2) return { ok: false, message: "Enter your name." };
  await query("UPDATE admins SET name = ? WHERE id = ?", [name, admin.id]);
  await logActivity({ ...admin, name }, "update", { type: "account", id: admin.id, summary: "Updated own profile name" });
  revalidatePath("/adminportal", "layout");
  return { ok: true, message: "Profile updated." };
}

/* ---------------- Enquiries ---------------- */

export async function updateEnquiryAction(_prev, formData) {
  const admin = await requireAdmin({ perm: "enquiries" });
  const id = int(formData, "id");
  const status = str(formData, "status");
  if (!id || !STATUS_LABELS[status]) return { ok: false, message: "Invalid enquiry or status." };
  const before = await queryOne("SELECT name, status FROM enquiries WHERE id = ?", [id]);
  if (!before) return { ok: false, message: "That enquiry no longer exists." };
  await query("UPDATE enquiries SET status = ?, notes = ? WHERE id = ?", [status, str(formData, "notes", 5000) || null, id]);
  const change = before.status !== status ? `status ${STATUS_LABELS[before.status]} → ${STATUS_LABELS[status]}` : "notes";
  await logActivity(admin, "update", { type: "enquiry", id, summary: `Enquiry from ${before.name}: ${change}` });
  revalidatePath("/adminportal", "layout");
  return { ok: true, message: "Enquiry updated." };
}

export async function deleteEnquiryAction(formData) {
  const admin = await requireAdmin({ perm: "enquiries" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT name FROM enquiries WHERE id = ?", [id]) : null;
  if (row) {
    await query("DELETE FROM enquiries WHERE id = ?", [id]);
    await logActivity(admin, "delete", { type: "enquiry", id, summary: `Deleted enquiry from ${row.name}` });
  }
  revalidatePath("/adminportal", "layout");
  redirect("/adminportal/enquiries?deleted=1");
}

/* ---------------- Subscribers ---------------- */

export async function toggleSubscriberAction(formData) {
  const admin = await requireAdmin({ perm: "subscribers" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT email, status FROM subscribers WHERE id = ?", [id]) : null;
  if (row) {
    await query("UPDATE subscribers SET status = IF(status = 'subscribed', 'unsubscribed', 'subscribed') WHERE id = ?", [id]);
    await logActivity(admin, "update", {
      type: "subscriber", id,
      summary: `${row.status === "subscribed" ? "Unsubscribed" : "Re-subscribed"} ${row.email}`,
    });
  }
  revalidatePath("/adminportal/subscribers");
}

export async function deleteSubscriberAction(formData) {
  const admin = await requireAdmin({ perm: "subscribers" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT email FROM subscribers WHERE id = ?", [id]) : null;
  if (row) {
    await query("DELETE FROM subscribers WHERE id = ?", [id]);
    await logActivity(admin, "delete", { type: "subscriber", id, summary: `Deleted subscriber ${row.email}` });
  }
  revalidatePath("/adminportal/subscribers");
}

/* ---------------- Team members (administrators only) ---------------- */

const pickRole = (v) => (ROLE_KEYS.includes(v) ? v : "editor");

export async function createUserAction(_prev, formData) {
  const admin = await requireAdmin({ perm: "users" });
  const name = str(formData, "name", 100);
  const email = str(formData, "email", 190).toLowerCase();
  const role = pickRole(str(formData, "role"));
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { ok: false, message: "Enter the person's name." };
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address." };
  const pwErr = validatePassword(password);
  if (pwErr) return { ok: false, message: pwErr };
  if (await queryOne("SELECT id FROM admins WHERE email = ?", [email])) {
    return { ok: false, message: "An account with that email already exists." };
  }
  const res = await query("INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)", [
    name, email, await hashPassword(password), role,
  ]);
  await logActivity(admin, "create", { type: "user", id: res.insertId, summary: `Added ${name} (${email}) as ${roleLabel(role)}` });
  revalidatePath("/adminportal/users");
  return { ok: true, message: `${name} can now sign in as ${roleLabel(role)}.` };
}

async function otherActiveAdministrators(excludeId) {
  const row = await queryOne("SELECT COUNT(*) AS n FROM admins WHERE role = 'administrator' AND is_active = 1 AND id <> ?", [excludeId]);
  return Number(row?.n || 0);
}

export async function saveUserAction(_prev, formData) {
  const me = await requireAdmin({ perm: "users" });
  const id = int(formData, "id");
  const target = id ? await queryOne("SELECT id, name, email, role, is_active FROM admins WHERE id = ?", [id]) : null;
  if (!target) return { ok: false, message: "That team member no longer exists." };

  const name = str(formData, "name", 100);
  const email = str(formData, "email", 190).toLowerCase();
  const isSelf = target.id === me.id;
  const role = isSelf ? target.role : pickRole(str(formData, "role"));
  const isActive = isSelf ? 1 : formData.get("is_active") === "on" ? 1 : 0;
  const password = String(formData.get("password") ?? "");

  if (name.length < 2) return { ok: false, message: "Enter the person's name." };
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address." };
  if (await queryOne("SELECT id FROM admins WHERE email = ? AND id <> ?", [email, id])) {
    return { ok: false, message: "Another account already uses that email." };
  }
  const losesAdmin = target.role === "administrator" && target.is_active && (role !== "administrator" || !isActive);
  if (losesAdmin && (await otherActiveAdministrators(id)) === 0) {
    return { ok: false, message: "There must always be at least one active Administrator." };
  }
  if (password) {
    const pwErr = validatePassword(password);
    if (pwErr) return { ok: false, message: pwErr };
  }

  await query("UPDATE admins SET name = ?, email = ?, role = ?, is_active = ? WHERE id = ?", [name, email, role, isActive, id]);
  if (password) await query("UPDATE admins SET password_hash = ? WHERE id = ?", [await hashPassword(password), id]);
  // Sign the person out everywhere when access is reduced or their password is reset
  if (!isActive || password || role !== target.role) await revokeSessions(id);

  const changes = [];
  if (role !== target.role) changes.push(`role ${roleLabel(target.role)} → ${roleLabel(role)}`);
  if (isActive !== Number(target.is_active)) changes.push(isActive ? "activated" : "deactivated");
  if (password) changes.push("password reset");
  if (name !== target.name || email !== target.email) changes.push("details updated");
  await logActivity(me, "update", { type: "user", id, summary: `${name}: ${changes.join(", ") || "saved without changes"}` });
  revalidatePath("/adminportal/users");
  return { ok: true, message: `${name} saved.${password || role !== target.role || !isActive ? " They have been signed out and must sign in again." : ""}` };
}

export async function deleteUserAction(formData) {
  const me = await requireAdmin({ perm: "users" });
  const id = int(formData, "id");
  if (!id || id === me.id) redirect("/adminportal/users?error=self");
  const target = await queryOne("SELECT id, name, role, is_active FROM admins WHERE id = ?", [id]);
  if (!target) redirect("/adminportal/users");
  if (target.role === "administrator" && target.is_active && (await otherActiveAdministrators(id)) === 0) {
    redirect("/adminportal/users?error=last-admin");
  }
  await query("DELETE FROM admins WHERE id = ?", [id]);
  await logActivity(me, "delete", { type: "user", id, summary: `Deleted team member ${target.name}` });
  revalidatePath("/adminportal/users");
  redirect("/adminportal/users?deleted=1");
}
