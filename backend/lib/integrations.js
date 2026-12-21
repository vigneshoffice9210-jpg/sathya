// Google & tracking settings: Tag Manager, Analytics, Ads, site verification, cookie consent, custom code,
// and the Google connection used by Site Kit. Stored in the `settings` table but kept apart from the
// site settings form (lib/defaults.js) so each page only saves its own keys.
import { cache } from "react";
import { query } from "./db";
import { decryptSecret } from "./secret";

export const INTEGRATION_DEFAULTS = {
  // Tracking codes (Admin → Tags & tracking)
  gtm_id: "",
  ga4_id: "",
  gads_id: "",
  gads_lead_label: "",
  track_events: "1",
  // Site verification
  gsc_verification: "",
  bing_verification: "",
  // Cookie consent (Google Consent Mode v2)
  consent_banner: "0",
  consent_text: "We use cookies to understand how visitors use our website and to improve it. You can accept or decline analytics cookies.",
  consent_link: "",
  // Custom code (administrators only)
  custom_head: "",
  custom_body: "",
  // Google connection for Site Kit (Admin → Site Kit → Connect Google)
  google_sa_json: "", //   encrypted service-account key
  google_sa_email: "", //  shown in the admin so you know which account to give access to
  gsc_property: "",
  ga4_property: "",
  psi_api_key: "", //      encrypted
  psi_url: "",
};
export const INTEGRATION_KEYS = Object.keys(INTEGRATION_DEFAULTS);

// Formats Google uses for each ID (checked on save, and again before anything is printed into a page)
export const ID_FORMATS = {
  gtm_id: /^GTM-[A-Z0-9]{4,12}$/,
  ga4_id: /^G-[A-Z0-9]{4,15}$/,
  gads_id: /^AW-\d{6,15}$/,
  gads_lead_label: /^[A-Za-z0-9_-]{4,40}$/,
  verification: /^[A-Za-z0-9_\-.=+/]{8,120}$/,
  ga4_property: /^\d{5,15}$/,
};

/** All integration settings, raw (the encrypted values stay encrypted). Admin use only. */
export async function loadIntegrations() {
  try {
    const rows = await query("SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?)", [INTEGRATION_KEYS]);
    return { ...INTEGRATION_DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
  } catch {
    return { ...INTEGRATION_DEFAULTS };
  }
}

/** Only what the public website needs to print tags. Never includes the Google connection. */
export const getTrackingConfig = cache(async () => {
  const s = await loadIntegrations();
  const ok = (re, v) => (re.test(v || "") ? v : "");
  return {
    gtm: ok(ID_FORMATS.gtm_id, s.gtm_id),
    ga4: ok(ID_FORMATS.ga4_id, s.ga4_id),
    gads: ok(ID_FORMATS.gads_id, s.gads_id),
    gadsLeadLabel: ok(ID_FORMATS.gads_lead_label, s.gads_lead_label),
    events: s.track_events !== "0",
    googleVerification: ok(ID_FORMATS.verification, s.gsc_verification),
    bingVerification: ok(ID_FORMATS.verification, s.bing_verification),
    consent: s.consent_banner === "1",
    consentText: s.consent_text || INTEGRATION_DEFAULTS.consent_text,
    consentLink: /^(\/|https:\/\/)[^\s"<>]*$/.test(s.consent_link || "") ? s.consent_link : "",
    customHead: s.custom_head || "",
    customBody: s.custom_body || "",
  };
});

/** The Google connection with secrets decrypted. Server-only. */
export async function googleConnection() {
  const s = await loadIntegrations();
  let account = null;
  if (s.google_sa_json) {
    try {
      account = JSON.parse(decryptSecret(s.google_sa_json));
    } catch {
      account = null;
    }
  }
  return {
    account,
    accountEmail: s.google_sa_email,
    hasKey: Boolean(s.google_sa_json),
    keyBroken: Boolean(s.google_sa_json) && !account,
    gscProperty: s.gsc_property,
    ga4Property: s.ga4_property,
    psiKey: s.psi_api_key ? decryptSecret(s.psi_api_key) : "",
    hasPsiKey: Boolean(s.psi_api_key),
    psiUrl: s.psi_url,
  };
}

/** Accepts either the code or the whole <meta …> tag Google/Bing gives you, and returns just the code. */
export function extractVerification(input) {
  const v = String(input || "").trim();
  const m = v.match(/content\s*=\s*["']([^"']+)["']/i);
  return (m ? m[1] : v).trim();
}

export async function saveIntegrationValues(values) {
  for (const [k, v] of Object.entries(values)) {
    if (!INTEGRATION_KEYS.includes(k)) continue;
    await query(
      "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [k, v ?? ""]
    );
  }
}
