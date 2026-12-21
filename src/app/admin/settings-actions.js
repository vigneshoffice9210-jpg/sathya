"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { checked, isImageUrl, str } from "@/lib/form";
import { DEFAULT_SETTINGS } from "@/lib/defaults";
import { isSafeHref, MENU_KEYS, SETTING_KEYS } from "@/lib/format";
import { EMAIL_RE } from "@/lib/validation";
import { hasFile, saveImageUpload } from "@/lib/uploads";
import { ensureBaseline, recordRevision } from "@/lib/revisions";

const TOGGLES = ["header_cta_show", "footer_show_services", "footer_show_newsletter", "chat_enabled"];
const LONG = { footer_about: 600, address: 300, chat_welcome: 400, chat_offline: 400 };
const MENU_LABELS = { header_menu: "Main menu", footer_menu: "Footer links", footer_bottom_menu: "Bottom bar links" };

function readMenu(fd, key, errors) {
  let list;
  try {
    list = JSON.parse(String(fd.get(key) || "[]"));
  } catch {
    errors.push(`${MENU_LABELS[key]}: could not be read – please try again.`);
    return "[]";
  }
  if (!Array.isArray(list)) list = [];
  const clean = [];
  for (const item of list.slice(0, 12)) {
    const label = String(item?.label || "").trim().slice(0, 40);
    const href = String(item?.href || "").trim().slice(0, 300);
    if (!label && !href) continue;
    if (!label) { errors.push(`${MENU_LABELS[key]}: every link needs a label.`); continue; }
    if (!isSafeHref(href)) { errors.push(`${MENU_LABELS[key]}: “${label}” needs a link starting with / (a page on this site) or https://`); continue; }
    clean.push({ label, href });
  }
  if (key === "header_menu" && clean.length === 0) errors.push("The main menu needs at least one link.");
  return JSON.stringify(clean);
}

async function loadSettings() {
  const rows = await query("SELECT setting_key, setting_value FROM settings");
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
}

export async function saveSettingsAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "settings" });
  const errors = [];
  const values = {};
  for (const k of SETTING_KEYS) {
    if (MENU_KEYS.includes(k)) values[k] = readMenu(fd, k, errors);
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
  if (Number(values.stat_retention) > 100) errors.push("Client retention can't be over 100%.");
  if (errors.length) return { ok: false, message: [...new Set(errors)].join(" ") };

  const before = await loadSettings();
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
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved. The website now shows the new details.", logo: values.logo_url };
}
