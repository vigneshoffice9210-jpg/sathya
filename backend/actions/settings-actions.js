"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "../lib/refresh";
import { query } from "../lib/db";
import { requireAdmin } from "../lib/auth";
import { logActivity } from "../lib/activity";
import { checked, isImageUrl, str } from "../lib/form";
import { DEFAULT_SETTINGS } from "../lib/defaults";
import { normalizeHex } from "../lib/theme";
import { isSafeHref, MENU_KEYS, SETTING_KEYS } from "../lib/format";
import { EMAIL_RE } from "../lib/validation";
import { hasFile, saveImageUpload } from "../lib/uploads";
import { ensureBaseline, recordRevision } from "../lib/revisions";
import { encryptSecret } from "../lib/secret";
import { loadMailSettings, mailConfig, sendMail } from "../lib/mail";

const TOGGLES = [
  "header_cta_show", "footer_show_services", "footer_show_newsletter", "chat_enabled",
  "mail_enabled", "chat_notify_new", "chat_notify_messages", "chat_email_replies", "chat_transcript",
  "form_notify", "form_autoreply", "newsletter_notify", "newsletter_welcome",
];
const SMTP_SECURITY = ["starttls", "ssl", "none"];
const LONG = { footer_about: 600, about_text: 800, address: 300, chat_welcome: 400, chat_offline: 400, form_autoreply_message: 3000, form_autoreply_subject: 200 };
async function loadSettings() {
  // Only this form's keys (Google / tracking settings are saved on their own page)
  const rows = await query("SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?)", [SETTING_KEYS]);
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
}

export async function saveSettingsAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "settings" });
  const errors = [];
  const values = {};
  const before = await loadSettings();
  for (const k of SETTING_KEYS) {
    if (k === "smtp_pass") {
      // Write-only: an empty field keeps the saved password; it is stored encrypted, never shown again
      const typed = String(fd.get("smtp_pass") ?? "").slice(0, 300);
      values[k] = checked(fd, "smtp_pass_clear") ? "" : typed ? encryptSecret(typed) : before.smtp_pass || "";
    } else if (MENU_KEYS.includes(k)) values[k] = before[k]; // menus are saved in Admin → Menus
    else if (TOGGLES.includes(k)) values[k] = checked(fd, k) ? "1" : "0";
    else values[k] = str(fd, k, LONG[k] || 300);
  }

  // Logo: uploaded file > "use default" > typed link
  const logoFile = fd.get("logo_file");
  if (hasFile(logoFile)) {
    const up = await saveImageUpload(logoFile);
    if (up.error) errors.push(`Logo: ${up.error}`);
    else values.logo_url = up.url;
  } else if (checked(fd, "logo_reset")) {
    values.logo_url = DEFAULT_SETTINGS.logo_url;
  }
  if (!values.logo_url) values.logo_url = DEFAULT_SETTINGS.logo_url;
  if (!isImageUrl(values.logo_url)) errors.push("Logo link must start with https:// or /");

  // Favicon: uploaded file > typed link
  const iconFile = fd.get("favicon_file");
  if (hasFile(iconFile)) {
    const up = await saveImageUpload(iconFile);
    if (up.error) errors.push(`Browser tab icon: ${up.error}`);
    else values.favicon_url = up.url;
  }
  if (!values.favicon_url) values.favicon_url = DEFAULT_SETTINGS.favicon_url;
  if (!isImageUrl(values.favicon_url)) errors.push("Browser tab icon link must start with https:// or /");

  // Brand colours: #rrggbb; an empty dark colour is worked out from the brand colour
  values.theme_brand = normalizeHex(values.theme_brand) || (values.theme_brand ? "" : DEFAULT_SETTINGS.theme_brand);
  if (!values.theme_brand) errors.push("Brand colour must be a colour code like #0a6fc2.");
  if (values.theme_dark) {
    values.theme_dark = normalizeHex(values.theme_dark);
    if (!values.theme_dark) errors.push("Dark colour must be a colour code like #05213f, or empty.");
  }

  if (values.site_name.length < 2) errors.push("Enter the website name.");
  if (!values.phone) errors.push("Phone is required.");
  if (!EMAIL_RE.test(values.email)) errors.push("Enter a valid contact email.");
  if (values.header_cta_show === "1") {
    if (!values.header_cta_label) errors.push("Enter the header button text, or hide the button.");
    if (!isSafeHref(values.header_cta_href)) errors.push("Header button link must start with / or https://");
  }
  for (const k of ["facebook", "instagram", "linkedin", "twitter"]) {
    if (values[k] && !/^https:\/\/[^\s]+$/i.test(values[k])) errors.push(`${k[0].toUpperCase() + k.slice(1)} link must start with https://`);
  }
  for (const k of ["stat_years", "stat_projects", "stat_clients", "stat_team", "stat_retention"]) {
    if (!/^\d{1,6}$/.test(values[k])) errors.push("Statistics must be whole numbers.");
  }
  if (values.chat_enabled === "1") {
    if (!values.chat_title) values.chat_title = DEFAULT_SETTINGS.chat_title;
    if (!values.chat_welcome) values.chat_welcome = DEFAULT_SETTINGS.chat_welcome;
    if (!values.chat_offline) values.chat_offline = DEFAULT_SETTINGS.chat_offline;
  }
  // Email (SMTP)
  if (!SMTP_SECURITY.includes(values.smtp_secure)) values.smtp_secure = "starttls";
  const badEmails = values.notify_to.split(/[,;\s]+/).filter(Boolean).filter((e) => !EMAIL_RE.test(e));
  if (badEmails.length) errors.push(`Notification emails: “${badEmails[0]}” isn't a valid email address.`);
  values.notify_to = values.notify_to.split(/[,;\s]+/).filter(Boolean).slice(0, 5).join(", ");
  const badForm = values.form_notify_to.split(/[,;\s]+/).filter(Boolean).filter((e) => !EMAIL_RE.test(e));
  if (badForm.length) errors.push(`Enquiry emails: “${badForm[0]}” isn't a valid email address.`);
  values.form_notify_to = values.form_notify_to.split(/[,;\s]+/).filter(Boolean).slice(0, 5).join(", ");
  if (values.form_autoreply === "1") {
    if (!values.form_autoreply_subject) values.form_autoreply_subject = DEFAULT_SETTINGS.form_autoreply_subject;
    if (values.form_autoreply_message.length < 10) errors.push("Thank-you email: write the message customers receive, or switch it off.");
  }
  if (values.mail_enabled === "1") {
    if (!/^(localhost|[a-z0-9-]+(\.[a-z0-9-]+)+)$/i.test(values.smtp_host)) errors.push("Email: enter the SMTP server, e.g. smtp.gmail.com.");
    const port = Number(values.smtp_port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push("Email: the SMTP port must be a number such as 587 or 465.");
    if (!EMAIL_RE.test(values.mail_from)) errors.push("Email: enter the address emails are sent from.");
    if (values.smtp_user && !values.smtp_pass) errors.push("Email: enter the SMTP password.");
    if (!values.notify_to && !EMAIL_RE.test(values.email)) errors.push("Email: add at least one address to notify.");
  }
  if (Number(values.stat_retention) > 100) errors.push("Client retention can't be over 100%.");
  if (errors.length) return { ok: false, message: [...new Set(errors)].join(" ") };

  await ensureBaseline("settings", 0, before);
  for (const [k, v] of Object.entries(values)) {
    await query(
      "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [k, v]
    );
  }
  const changed = SETTING_KEYS.filter((k) => String(before[k] ?? "") !== String(values[k] ?? ""));
  await recordRevision("settings", 0, values, admin, changed.length ? `Changed ${changed.length} setting${changed.length > 1 ? "s" : ""}` : "Saved");
  await logActivity(admin, "update", {
    type: "settings", id: 0,
    summary: changed.length ? `Site settings: ${changed.slice(0, 6).join(", ")}${changed.length > 6 ? "…" : ""}` : "Saved site settings (no changes)",
  });
  refreshSite();
  return { ok: true, message: "Settings saved. The website now shows the new details.", logo: values.logo_url };
}

/** Sends a test email with the SAVED email settings (Site settings → Email → Send test email). */
const testSends = new Map();
export async function sendTestEmailAction(to) {
  const admin = await requireAdmin({ perm: "settings" });
  const now = Date.now();
  const recent = (testSends.get(admin.id) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 5) return { ok: false, message: "Too many test emails. Wait a minute and try again." };
  testSends.set(admin.id, [...recent, now]);

  const address = String(to || admin.email).trim().slice(0, 190);
  if (!EMAIL_RE.test(address)) return { ok: false, message: "Enter a valid email address to send the test to." };
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg) return { ok: false, message: "Email is switched off or not set up. Fill in the server details, tick “Send emails from the website” and save first." };
  const res = await sendMail(cfg, {
    kind: "Test email",
    to: address,
    subject: `Test email from ${s.site_name || "your website"}`,
    text: [`Hi ${admin.name.split(" ")[0]},`, "", "This is a test email from your website's admin panel. Email is set up correctly: chat and enquiry notifications will be delivered.", "", `Server: ${cfg.host}:${cfg.port} (${cfg.secure})`, `From: ${cfg.from}`].join("\n"),
  });
  await logActivity(admin, "update", { type: "settings", id: 0, summary: res.ok ? `Sent a test email to ${address}` : "Test email failed" });
  return res.ok ? { ok: true, message: `Test email sent to ${address}. Check the inbox (and the spam folder).` } : { ok: false, message: res.error };
}
