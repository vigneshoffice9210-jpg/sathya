import { DEFAULT_SETTINGS } from "./defaults.js";

const dateFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: "Asia/Kolkata" });

export const fmtDateTime = (d) => (d ? dateFmt.format(new Date(d)) : "—");
export const fmtDate = (d) => (d ? dayFmt.format(new Date(d)) : "—");
export const fmtTime = (d) => (d ? timeFmt.format(new Date(d)) : "");

/** "5 min ago", "yesterday", or a date – for activity feeds. */
/** "Chrome on Windows" from a user-agent string (for the signed-in devices list). */
export function describeDevice(ua = "") {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox"
    : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iPhone / iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "unknown device";
  return `${browser} on ${os}`;
}

export function timeAgo(d) {
  if (!d) return "—";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return "yesterday";
  return fmtDate(d);
}

export const STATUS_LABELS = { new: "New", in_progress: "In progress", closed: "Closed", spam: "Spam" };

/** Only allow redirects to local admin paths (prevents open redirects via ?next=). */
export function safeNext(next) {
  return typeof next === "string" && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
}

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);
export const MENU_KEYS = ["header_menu", "footer_menu", "footer_bottom_menu"];

/**
 * Menu links are stored as JSON [{ label, href, show }]; anything malformed falls back to the default menu.
 * show: false keeps a link in the menu editor without showing it on the website (older menus have no flag = shown).
 */
export function parseMenu(json, fallbackJson = "[]") {
  const clean = (list) =>
    Array.isArray(list)
      ? list
          .filter((i) => i && typeof i.label === "string" && typeof i.href === "string" && i.label.trim() && isSafeHref(i.href))
          .map((i) => ({ label: i.label.trim().slice(0, 40), href: i.href.trim().slice(0, 300), show: i.show !== false }))
      : null;
  try {
    const list = clean(JSON.parse(json));
    if (list) return list;
  } catch {}
  try {
    return clean(JSON.parse(fallbackJson)) || [];
  } catch {
    return [];
  }
}

/** Internal path (/about) or full https/mailto/tel link. */
export function isSafeHref(href) {
  return /^\/(?!\/)/.test(href) || /^(https?:\/\/|mailto:|tel:)[^\s]+$/i.test(href);
}

export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
