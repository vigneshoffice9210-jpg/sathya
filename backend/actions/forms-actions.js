"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { refreshSite } from "../lib/refresh";
import { redirect } from "next/navigation";
import { query, queryOne } from "../lib/db";
import { requireAdmin } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { logEvent } from "../lib/logs";
import { requestInfo } from "../lib/request";
import { sendFormEmails } from "../lib/mail";
import { getFormById, senderOf } from "../lib/forms";
import { formTokenProblem, hit } from "../lib/guard";
import {
  DEFAULT_SETTINGS, EMAIL_RE, TEMPLATES, displayValue, isInput, normalizeFields, readValues, slugify, validateSubmission,
} from "../lib/form-builder";

const str = (fd, k, max) => String(fd.get(k) ?? "").trim().slice(0, max);
const RESERVED_SLUGS = new Set(["new", "admin", "adminportal", "api"]);

async function uniqueSlug(base, exceptId = 0) {
  const root = slugify(base) || "form";
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? root : `${root}-${i}`.slice(0, 80);
    if (RESERVED_SLUGS.has(slug)) continue;
    const taken = await queryOne("SELECT id FROM forms WHERE slug = ? AND id <> ?", [slug, exceptId]);
    if (!taken) return slug;
  }
  return `${root}-${Date.now()}`;
}

/* ---------------- Admin: forms ---------------- */

export async function createFormAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const key = TEMPLATES[String(fd.get("template"))] ? String(fd.get("template")) : "blank";
  const t = TEMPLATES[key];
  const name = key === "blank" ? "Untitled form" : t.name;
  const slug = await uniqueSlug(name);
  const { fields } = normalizeFields(t.fields());
  const res = await query("INSERT INTO forms (name, slug, title, description, fields, settings, is_active) VALUES (?, ?, ?, ?, ?, ?, 0)", [
    name, slug, key === "blank" ? "" : t.name, "", JSON.stringify(fields), JSON.stringify(DEFAULT_SETTINGS),
  ]);
  await logActivity(admin, "create", { type: "form", id: res.insertId, summary: `Created form “${name}”` });
  redirect(`/adminportal/forms/${res.insertId}?created=1`);
}

export async function saveFormAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const id = Number.parseInt(fd.get("id"), 10);
  const before = await getFormById(id);
  if (!before) return { ok: false, message: "This form no longer exists." };
  const errors = [];

  const name = str(fd, "name", 120);
  if (name.length < 2) errors.push("Give the form a name (only your team sees it).");
  let slug = slugify(str(fd, "slug", 80));
  if (!slug) slug = await uniqueSlug(name, id);
  else if (RESERVED_SLUGS.has(slug)) errors.push(`The web address “${slug}” is reserved. Choose another.`);
  else if (await queryOne("SELECT id FROM forms WHERE slug = ? AND id <> ?", [slug, id])) errors.push(`Another form already uses the address “${slug}”.`);
  const title = str(fd, "title", 160);
  const description = str(fd, "description", 600);

  let rawFields;
  try {
    rawFields = JSON.parse(String(fd.get("fields") || "[]"));
  } catch {
    rawFields = null;
    errors.push("The fields couldn't be read. Please try again.");
  }
  const { fields, errors: fieldErrors } = normalizeFields(rawFields || []);
  errors.push(...fieldErrors);

  // Settings
  const settings = {
    submit_label: str(fd, "submit_label", 40) || DEFAULT_SETTINGS.submit_label,
    success_message: str(fd, "success_message", 500) || DEFAULT_SETTINGS.success_message,
    redirect_url: str(fd, "redirect_url", 300),
    notify: fd.get("notify") === "on" ? "1" : "0",
    notify_to: str(fd, "notify_to", 500),
    notify_subject: str(fd, "notify_subject", 200) || DEFAULT_SETTINGS.notify_subject,
    autoreply: fd.get("autoreply") === "on" ? "1" : "0",
    autoreply_subject: str(fd, "autoreply_subject", 200) || DEFAULT_SETTINGS.autoreply_subject,
    autoreply_message: str(fd, "autoreply_message", 3000) || DEFAULT_SETTINGS.autoreply_message,
    max_per_hour: String(Math.min(100, Math.max(1, Number.parseInt(fd.get("max_per_hour"), 10) || 5))),
  };
  if (settings.redirect_url && !/^(\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/.test(settings.redirect_url)) errors.push("“Go to a page after sending” must start with / (a page on this site) or https://");
  const emails = settings.notify_to.split(/[,;\s]+/).filter(Boolean);
  const bad = emails.find((e) => !EMAIL_RE.test(e));
  if (bad) errors.push(`Notification emails: “${bad}” isn't a valid email address.`);
  settings.notify_to = emails.slice(0, 5).join(", ");
  if (settings.autoreply === "1" && !fields.some((f) => f.type === "email")) errors.push("The thank-you email needs an Email field in the form, so we know where to send it.");

  const isActive = fd.get("is_active") === "on";
  if (errors.length) return { ok: false, message: [...new Set(errors)].join(" ") };

  await query("UPDATE forms SET name = ?, slug = ?, title = ?, description = ?, fields = ?, settings = ?, is_active = ? WHERE id = ?", [
    name, slug, title, description, JSON.stringify(fields), JSON.stringify(settings), isActive ? 1 : 0, id,
  ]);
  await logActivity(admin, "update", { type: "form", id, summary: `Saved form “${name}” (${fields.filter(isInput).length} questions${isActive ? "" : ", switched off"})` });
  refreshSite(); // the form may be shown on its own page and inside blog posts
  return { ok: true, message: isActive ? `Saved. The form is live at /forms/${slug}.` : "Saved. The form is switched off, so visitors can't see it yet.", slug };
}

export async function duplicateFormAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const form = await getFormById(Number.parseInt(fd.get("id"), 10));
  if (!form) redirect("/adminportal/forms");
  const name = `${form.name} (copy)`.slice(0, 120);
  const slug = await uniqueSlug(`${form.slug}-copy`);
  const res = await query("INSERT INTO forms (name, slug, title, description, fields, settings, is_active) VALUES (?, ?, ?, ?, ?, ?, 0)", [
    name, slug, form.title, form.description, JSON.stringify(form.fields), JSON.stringify(form.settings),
  ]);
  await logActivity(admin, "create", { type: "form", id: res.insertId, summary: `Copied form “${form.name}”` });
  redirect(`/adminportal/forms/${res.insertId}`);
}

export async function toggleFormAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const form = await getFormById(Number.parseInt(fd.get("id"), 10));
  if (!form) return;
  await query("UPDATE forms SET is_active = ? WHERE id = ?", [form.isActive ? 0 : 1, form.id]);
  await logActivity(admin, form.isActive ? "unpublish" : "publish", { type: "form", id: form.id, summary: `${form.isActive ? "Switched off" : "Switched on"} form “${form.name}”` });
  refreshSite();
}

export async function deleteFormAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const form = await getFormById(Number.parseInt(fd.get("id"), 10));
  if (form) {
    await query("DELETE FROM forms WHERE id = ?", [form.id]);
    await logActivity(admin, "delete", { type: "form", id: form.id, summary: `Deleted form “${form.name}” and its submissions` });
    refreshSite();
  }
  redirect("/adminportal/forms?deleted=1");
}

/* ---------------- Admin: submissions ---------------- */

export async function setSubmissionStatusAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const id = Number.parseInt(fd.get("id"), 10);
  const status = ["new", "read", "archived"].includes(String(fd.get("status"))) ? String(fd.get("status")) : "read";
  const row = await queryOne("SELECT form_id FROM form_submissions WHERE id = ?", [id]);
  if (!row) return;
  await query("UPDATE form_submissions SET status = ? WHERE id = ?", [status, id]);
  await logActivity(admin, "update", { type: "submission", id, summary: `Marked a form submission as ${status}` });
  revalidatePath(`/adminportal/forms/${row.form_id}/submissions`);
}

export async function markAllReadAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const formId = Number.parseInt(fd.get("form_id"), 10);
  const res = await query("UPDATE form_submissions SET status = 'read' WHERE form_id = ? AND status = 'new'", [formId]);
  await logActivity(admin, "update", { type: "form", id: formId, summary: `Marked ${res.affectedRows} submission(s) as read` });
  revalidatePath(`/adminportal/forms/${formId}/submissions`);
}

export async function deleteSubmissionAction(fd) {
  const admin = await requireAdmin({ perm: "forms" });
  const id = Number.parseInt(fd.get("id"), 10);
  const row = await queryOne("SELECT form_id FROM form_submissions WHERE id = ?", [id]);
  if (row) {
    await query("DELETE FROM form_submissions WHERE id = ?", [id]);
    await logActivity(admin, "delete", { type: "submission", id, summary: "Deleted a form submission" });
  }
  redirect(`/adminportal/forms/${row?.form_id || ""}${row ? "/submissions?deleted=1" : ""}`);
}

/* ---------------- Website: sending a form ---------------- */

export async function submitFormAction(slug, fd) {
  const generic = "We couldn't send the form just now. Please try again in a moment.";
  // Spam trap: a hidden field people never see
  if (String(fd.get("_hp") || "")) return { ok: true, message: "Thank you!" };

  let form;
  try {
    const row = await queryOne("SELECT id FROM forms WHERE slug = ? AND is_active = 1", [String(slug || "").slice(0, 80)]);
    form = row && (await getFormById(row.id));
  } catch (err) {
    logEvent("error", "form", `A form (${slug}) couldn't be loaded for sending`, { details: err });
    return { ok: false, message: generic };
  }
  if (!form) return { ok: false, message: "This form isn't available any more. Please refresh the page." };
  // Signed page token: bots that post directly get a fake success; people who were too quick are told so
  const tokenProblem = formTokenProblem(fd.get("_ft"));
  if (tokenProblem?.fake) return { ok: true, message: form.settings.success_message };
  if (tokenProblem) return tokenProblem;

  // Same rules as in the browser – checked again here because a browser can be bypassed
  const values = readValues(form.fields, (k) => fd.get(k), (k) => fd.getAll(k));
  const { errors, ok } = validateSubmission(form.fields, values);
  if (!ok) return { ok: false, message: "Please correct the highlighted fields.", errors };

  try {
    const { ip, userAgent } = await requestInfo();
    const sender = senderOf(form.fields, values);
    // Counted atomically, so many requests sent at the same moment can't all slip under the limit
    const perHour = Math.min(Math.max(Number(form.settings.max_per_hour) || 5, 1), 100);
    const limits = [
      await hit(`form:${form.id}:ip:${ip}`, perHour, 3600),
      await hit(`forms:ipday:${ip}`, 40, 86400),
      sender.email ? await hit(`form:${form.id}:email:${sender.email.toLowerCase()}`, Math.max(perHour, 5), 86400) : { ok: true },
    ];
    if (limits.some((l) => !l.ok)) {
      return { ok: false, message: "You've sent this form several times already. Please wait a while before sending it again." };
    }
    const rows = form.fields.filter(isInput).map((f) => ({ key: f.key, label: f.label, value: displayValue(f, values[f.key]) }));
    const page = String(fd.get("_page") || "").slice(0, 300);
    const res = await query(
      "INSERT INTO form_submissions (form_id, data, email, page_url, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)",
      [form.id, JSON.stringify(rows), sender.email || null, page.startsWith("/") ? page : null, ip, userAgent?.slice(0, 300) || null]
    );
    after(() => sendFormEmails(form, res.insertId, rows, sender));
    return { ok: true, message: form.settings.success_message, redirect: form.settings.redirect_url || "" };
  } catch (err) {
    console.error("[forms] submit failed:", err.code || err.message);
    logEvent("error", "form", `A “${form.name}” form submission couldn't be saved`, { details: err, path: `/forms/${form.slug}` });
    return { ok: false, message: generic };
  }
}
