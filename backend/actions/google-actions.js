"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "../lib/refresh";
import { requireAdmin } from "../lib/auth";
import { can } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { checked, str } from "../lib/form";
import { encryptSecret } from "../lib/secret";
import { ID_FORMATS, INTEGRATION_DEFAULTS, extractVerification, loadIntegrations, saveIntegrationValues } from "../lib/integrations";
import { clearGoogleCache, runPageSpeed, testGoogleConnection } from "../lib/google";

const MAX_CODE = 20000;

/* ---------------- Tags & tracking ---------------- */

export async function saveTrackingAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "tracking" });
  const errors = [];
  const notes = [];
  const id = (k) => str(fd, k, 40).replace(/\s+/g, "").toUpperCase();

  const values = {
    gtm_id: id("gtm_id"),
    ga4_id: id("ga4_id"),
    gads_id: id("gads_id"),
    gads_lead_label: str(fd, "gads_lead_label", 40).replace(/\s+/g, ""),
    track_events: checked(fd, "track_events") ? "1" : "0",
    gsc_verification: extractVerification(str(fd, "gsc_verification", 400)),
    bing_verification: extractVerification(str(fd, "bing_verification", 400)),
    consent_banner: checked(fd, "consent_banner") ? "1" : "0",
    consent_text: str(fd, "consent_text", 400) || INTEGRATION_DEFAULTS.consent_text,
    consent_link: str(fd, "consent_link", 300),
  };

  if (values.gtm_id && !ID_FORMATS.gtm_id.test(values.gtm_id)) errors.push("Tag Manager ID looks like GTM-XXXXXXX (find it at the top of your Tag Manager workspace).");
  if (values.ga4_id && !ID_FORMATS.ga4_id.test(values.ga4_id)) errors.push("Analytics measurement ID looks like G-XXXXXXXXXX (Admin → Data streams → your web stream).");
  if (values.gads_id && !ID_FORMATS.gads_id.test(values.gads_id)) errors.push("Google Ads ID looks like AW-123456789.");
  if (values.gads_lead_label && !ID_FORMATS.gads_lead_label.test(values.gads_lead_label)) errors.push("The Google Ads conversion label should be letters, numbers, - or _ only (the part after the / in send_to).");
  if (values.gads_lead_label && !values.gads_id) errors.push("Add the Google Ads ID to use a conversion label.");
  if (values.gsc_verification && !ID_FORMATS.verification.test(values.gsc_verification)) errors.push("Paste the Google verification code (or the whole <meta> tag Search Console gives you).");
  if (values.bing_verification && !ID_FORMATS.verification.test(values.bing_verification)) errors.push("Paste the Bing verification code (or the whole <meta> tag).");
  if (values.consent_link && !/^(\/|https:\/\/)[^\s"<>]*$/.test(values.consent_link)) errors.push("Cookie banner link must start with / (a page on this site) or https://");
  if (values.gtm_id && values.ga4_id) notes.push("Tip: if Google Analytics is also set up inside Tag Manager, clear the Analytics ID here so visits aren't counted twice.");

  // Custom code can run anything on the website, so only administrators may change it
  if (can(admin, "google")) {
    values.custom_head = String(fd.get("custom_head") ?? "").trim().slice(0, MAX_CODE);
    values.custom_body = String(fd.get("custom_body") ?? "").trim().slice(0, MAX_CODE);
    for (const [k, label] of [["custom_head", "Code for the <head>"], ["custom_body", "Code after <body>"]]) {
      if (values[k] && !/^\s*</.test(values[k])) errors.push(`${label} must be HTML, starting with a tag such as <script> or <meta>.`);
      if (/<\/?(html|head|body)\b/i.test(values[k])) errors.push(`${label}: paste only the snippet, without <html>, <head> or <body> tags.`);
    }
  }

  if (errors.length) return { ok: false, message: errors.join(" ") };

  const before = await loadIntegrations();
  await saveIntegrationValues(values);
  const changed = Object.keys(values).filter((k) => String(before[k] ?? "") !== String(values[k] ?? ""));
  await logActivity(admin, "update", {
    type: "tracking", id: 0,
    summary: changed.length ? `Tags & tracking: ${changed.join(", ")}` : "Saved tags & tracking (no changes)",
  });
  refreshSite();
  return { ok: true, message: ["Saved. The website now uses these settings.", ...notes].join(" ") };
}

/* ---------------- Connect Google (Site Kit) ---------------- */

function readServiceAccount(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: "The key isn't valid JSON. Open the downloaded .json file and paste everything, from { to }." };
  }
  if (json.type !== "service_account" || !json.client_email || !/BEGIN PRIVATE KEY/.test(json.private_key || "")) {
    return { error: "This isn't a service-account key. In Google Cloud → IAM & Admin → Service accounts → Keys, choose Add key → JSON." };
  }
  // Keep only what's needed to sign in
  const { type, project_id, private_key_id, private_key, client_email, client_id } = json;
  return { account: { type, project_id, private_key_id, private_key, client_email, client_id } };
}

export async function saveGoogleConnectionAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "google" });
  const before = await loadIntegrations();
  const errors = [];
  const values = {};

  // Service-account key: write-only, stored encrypted
  const keyText = String(fd.get("google_sa_json") ?? "").trim().slice(0, 10000);
  if (checked(fd, "google_sa_clear")) {
    values.google_sa_json = "";
    values.google_sa_email = "";
  } else if (keyText) {
    const sa = readServiceAccount(keyText);
    if (sa.error) errors.push(sa.error);
    else {
      values.google_sa_json = encryptSecret(JSON.stringify(sa.account));
      values.google_sa_email = sa.account.client_email;
    }
  }

  // Search Console property: "sc-domain:example.com" or a URL prefix like "https://www.example.com/"
  let gsc = str(fd, "gsc_property", 300).replace(/\s+/g, "");
  if (gsc && !gsc.startsWith("sc-domain:")) {
    if (/^https?:\/\/[^\s/]+/i.test(gsc)) { if (!gsc.endsWith("/")) gsc += "/"; }
    else if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(gsc)) gsc = `sc-domain:${gsc.toLowerCase()}`;
    else errors.push("Search Console property: use your domain (example.com) or the full address (https://www.example.com/), exactly as shown in Search Console.");
  }
  values.gsc_property = gsc;

  // GA4 property ID: numbers only (people often paste the G- measurement ID or "properties/123")
  const ga = str(fd, "ga4_property", 60).replace(/\s+/g, "");
  if (/^G-/i.test(ga)) errors.push("Analytics property ID: that's the measurement ID (G-…). Use the numeric Property ID from Analytics → Admin → Property details. The G- ID goes in Tags & tracking.");
  else if (ga && !ID_FORMATS.ga4_property.test(ga.replace(/^properties\//, ""))) errors.push("Analytics property ID should be numbers only, e.g. 412345678.");
  values.ga4_property = ga.replace(/^properties\//, "");

  // PageSpeed: optional API key (write-only) and the page to test
  const psiKey = str(fd, "psi_api_key", 100);
  if (checked(fd, "psi_api_key_clear")) values.psi_api_key = "";
  else if (psiKey) {
    if (!/^[A-Za-z0-9_-]{30,60}$/.test(psiKey)) errors.push("The PageSpeed API key doesn't look right (it starts with AIza…).");
    else values.psi_api_key = encryptSecret(psiKey);
  }
  const psiUrl = str(fd, "psi_url", 300);
  if (psiUrl && !/^https?:\/\/[^\s"<>]+$/i.test(psiUrl)) errors.push("Page to test must be a full address starting with https://");
  values.psi_url = psiUrl;

  if (errors.length) return { ok: false, message: errors.join(" ") };

  await saveIntegrationValues(values);
  await clearGoogleCache();
  globalThis.__googleTokens?.clear();
  const changed = Object.keys(values).filter((k) => String(before[k] ?? "") !== String(values[k] ?? "")).map((k) => (k === "google_sa_json" ? "service-account key" : k));
  await logActivity(admin, "update", { type: "google", id: 0, summary: changed.length ? `Google connection: ${changed.join(", ")}` : "Saved Google connection (no changes)" });
  revalidatePath("/adminportal/site-kit");
  return { ok: true, message: "Saved. Use “Test connection” to check that Google gives access." };
}

export async function testGoogleConnectionAction() {
  await requireAdmin({ perm: "google" });
  return testGoogleConnection();
}

/* ---------------- Site Kit reports ---------------- */

export async function refreshSiteKitAction() {
  const admin = await requireAdmin({ perm: "sitekit" });
  await clearGoogleCache("gsc:");
  await clearGoogleCache("ga4:");
  revalidatePath("/adminportal/site-kit");
  await logActivity(admin, "update", { type: "google", id: 0, summary: "Refreshed Site Kit reports" });
  return { ok: true };
}

const lastRun = new Map();
export async function runPageSpeedAction(strategy) {
  await requireAdmin({ perm: "sitekit" });
  const s = strategy === "desktop" ? "desktop" : "mobile";
  if (Date.now() - (lastRun.get(s) || 0) < 20_000) return { error: "A test was just started. Wait a few seconds and try again." };
  lastRun.set(s, Date.now());
  const result = await runPageSpeed(s);
  revalidatePath("/adminportal/site-kit");
  return result.error ? { error: result.error } : { ok: true };
}
