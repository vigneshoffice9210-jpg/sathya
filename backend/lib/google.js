// Site Kit: reads Google Search Console, Google Analytics 4 and PageSpeed Insights for the admin dashboard.
// Signs in with a Google Cloud *service account* (JSON key pasted in Admin → Site Kit → Connect Google),
// so there is no OAuth screen and nothing extra to install. Reports are cached in `integration_cache`.
import crypto from "node:crypto";
import { query } from "./db";
import { googleConnection } from "./integrations";
import { logEvent } from "./logs";

const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly", "https://www.googleapis.com/auth/analytics.readonly"];
const REPORT_TTL = 60 * 60; //        Search Console / Analytics: refresh at most hourly
const PAGESPEED_TTL = 24 * 60 * 60; // PageSpeed: keep the last test for a day (re-run any time)
export const RANGES = [7, 28, 90];

// For automated tests only: send every Google request to a local fake server instead.
const MOCK = process.env.GOOGLE_API_MOCK;
const api = (url) => (MOCK ? url.replace(/^https:\/\/([^/]+)/, `${MOCK.replace(/\/$/, "")}/$1`) : url);

export class GoogleError extends Error {
  constructor(message, details) {
    super(message);
    this.details = details;
  }
}

/* ---------------- Sign-in (service account → access token) ---------------- */

const b64url = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const g = globalThis;
g.__googleTokens ??= new Map();

async function accessToken(account) {
  const hit = g.__googleTokens.get(account.client_email);
  if (hit && hit.expires > Date.now() + 60_000) return hit.token;
  const now = Math.floor(Date.now() / 1000);
  // Always Google's own endpoint: a pasted key file can't redirect the signed request (and private key use) elsewhere
  const tokenUri = "https://oauth2.googleapis.com/token";
  const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ iss: account.client_email, scope: SCOPES.join(" "), aud: tokenUri, iat: now, exp: now + 3600 })}`;
  let signature;
  try {
    signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(account.private_key, "base64url");
  } catch (err) {
    throw new GoogleError("The private key in the JSON file couldn't be read. Download a new JSON key and paste it again.", err.message);
  }
  let res;
  try {
    res = await fetch(api(tokenUri), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw new GoogleError("Couldn't reach Google. Check the server's internet connection.", err.message);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const reason = `${body.error || res.status}: ${body.error_description || ""}`;
    if (/invalid_grant/i.test(reason) && /time|iat|exp/i.test(reason)) throw new GoogleError("Google rejected the sign-in because the server's clock is wrong. Correct the server time and try again.", reason);
    if (/invalid_grant|invalid_client|unauthorized_client|account not found|disabled/i.test(reason)) throw new GoogleError("Google rejected the service-account key. It may have been deleted or disabled. Create a new JSON key in Google Cloud and paste it again.", reason);
    throw new GoogleError("Google sign-in failed. Check the JSON key.", reason);
  }
  g.__googleTokens.set(account.client_email, { token: body.access_token, expires: Date.now() + (Number(body.expires_in) || 3600) * 1000 });
  return body.access_token;
}

/* ---------------- Requests with friendly errors ---------------- */

const SERVICE = {
  searchconsole: { name: "Google Search Console API", access: "Search Console → Settings → Users and permissions → Add user (Restricted is enough)" },
  analytics: { name: "Google Analytics Data API", access: "Google Analytics → Admin → Property access management → Add users (Viewer is enough)" },
  pagespeed: { name: "PageSpeed Insights API", access: "" },
};

async function gfetch(service, url, { method = "GET", body, token } = {}) {
  let res;
  try {
    res = await fetch(api(url), {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(service === "pagespeed" ? 90000 : 20000),
      cache: "no-store",
    });
  } catch (err) {
    if (err.name === "TimeoutError") throw new GoogleError(service === "pagespeed" ? "The PageSpeed test took too long. Try again in a minute." : "Google took too long to answer. Try again in a minute.", err.message);
    throw new GoogleError("Couldn't reach Google. Check the server's internet connection.", err.message);
  }
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;

  const e = data.error || {};
  const text = `${res.status} ${e.status || ""} ${e.message || ""} ${JSON.stringify(e.details || [])}`;
  const svc = SERVICE[service];
  let message;
  if (/SERVICE_DISABLED|has not been used in project|is disabled|accessNotConfigured/i.test(text)) message = `Turn on the ${svc.name} in Google Cloud (APIs & Services → Library → ${svc.name} → Enable), then wait a few minutes.`;
  else if (res.status === 429 || /RATE_LIMIT|quota/i.test(text)) message = "Google's usage limit was reached. Try again later." + (service === "pagespeed" ? " Adding a PageSpeed API key raises the limit." : "");
  else if (service === "pagespeed" && /FAILED_DOCUMENT_REQUEST|ERRORED_DOCUMENT_REQUEST|DNS_FAILURE|NO_FCP|lighthouseError|Unable to process request/i.test(text)) message = "Google couldn't open that page. PageSpeed can only test a public website (not localhost), so check the address.";
  else if (service === "pagespeed" && /API key not valid|API_KEY_INVALID/i.test(text)) message = "The PageSpeed API key isn't valid. Check it, or remove it to test without a key.";
  else if (res.status === 403 || res.status === 401) message = `The service account has no access yet. Add it in ${svc.access}.`;
  else if (res.status === 404) message = service === "analytics" ? "That Analytics property ID wasn't found. Use the numeric Property ID from Admin → Property settings." : "That Search Console property wasn't found. Check the property address.";
  else if (res.status === 400 && service === "analytics") message = "Google Analytics didn't accept the request. Check the property ID (numbers only, not the G- measurement ID).";
  else message = `${svc.name} error: ${e.message || res.statusText}`;
  throw new GoogleError(message, text.slice(0, 1500));
}

/* ---------------- Cache ---------------- */

async function cached(key, ttl, force, fn) {
  if (!force) {
    const rows = await query("SELECT data, fetched_at FROM integration_cache WHERE cache_key = ? AND fetched_at > UTC_TIMESTAMP() - INTERVAL ? SECOND", [key, ttl]).catch(() => []);
    if (rows[0]) {
      try {
        return { ...JSON.parse(rows[0].data), fetchedAt: rows[0].fetched_at, fromCache: true };
      } catch {}
    }
  }
  const data = await fn();
  await query(
    "INSERT INTO integration_cache (cache_key, data, fetched_at) VALUES (?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE data = VALUES(data), fetched_at = VALUES(fetched_at)",
    [key, JSON.stringify(data)]
  ).catch(() => {});
  return { ...data, fetchedAt: new Date(), fromCache: false };
}

export async function lastCached(key) {
  const rows = await query("SELECT data, fetched_at FROM integration_cache WHERE cache_key = ?", [key]).catch(() => []);
  if (!rows[0]) return null;
  try {
    return { ...JSON.parse(rows[0].data), fetchedAt: rows[0].fetched_at };
  } catch {
    return null;
  }
}

export async function clearGoogleCache(prefix = "") {
  await query("DELETE FROM integration_cache WHERE cache_key LIKE ?", [`${prefix}%`]).catch(() => {});
}

/** Runs a report; on failure logs it and returns { error } instead of throwing. */
async function safely(label, fn) {
  try {
    return await fn();
  } catch (err) {
    const message = err instanceof GoogleError ? err.message : "Something went wrong while loading this report.";
    logEvent("warning", "google", `${label}: ${message}`, { details: err.details || err });
    return { error: message };
  }
}

/* ---------------- Dates ---------------- */

const day = (offsetDays) => new Date(Date.now() - offsetDays * 86400000).toISOString().slice(0, 10);

/* ---------------- Search Console ---------------- */

export async function searchConsoleReport(days, { force = false } = {}) {
  const c = await googleConnection();
  if (!c.account || !c.gscProperty) return { notConnected: true };
  return safely("Search Console", () =>
    cached(`gsc:${c.gscProperty}:${days}`, REPORT_TTL, force, async () => {
      const token = await accessToken(c.account);
      // Search Console data arrives 2–3 days late
      const end = day(2), start = day(days + 1), prevEnd = day(days + 2), prevStart = day(days * 2 + 1);
      const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(c.gscProperty)}/searchAnalytics/query`;
      const q = (body) => gfetch("searchconsole", url, { method: "POST", token, body: { dataState: "all", ...body } });
      const [byDate, queries, pages] = await Promise.all([
        q({ startDate: prevStart, endDate: end, dimensions: ["date"], rowLimit: 500 }),
        q({ startDate: start, endDate: end, dimensions: ["query"], rowLimit: 10 }),
        q({ startDate: start, endDate: end, dimensions: ["page"], rowLimit: 10 }),
      ]);
      const rows = byDate.rows || [];
      const sum = (list) => {
        const clicks = list.reduce((a, r) => a + r.clicks, 0);
        const impressions = list.reduce((a, r) => a + r.impressions, 0);
        const posWeighted = list.reduce((a, r) => a + r.position * r.impressions, 0);
        return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? posWeighted / impressions : 0 };
      };
      const current = rows.filter((r) => r.keys[0] >= start);
      const previous = rows.filter((r) => r.keys[0] < start);
      return {
        range: { start, end },
        totals: sum(current),
        previous: sum(previous),
        daily: current.map((r) => ({ date: r.keys[0], clicks: r.clicks, impressions: r.impressions })),
        queries: (queries.rows || []).map((r) => ({ query: r.keys[0], clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position })),
        pages: (pages.rows || []).map((r) => ({ page: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })),
      };
    })
  );
}

/* ---------------- Google Analytics 4 ---------------- */

export async function analyticsReport(days, { force = false } = {}) {
  const c = await googleConnection();
  if (!c.account || !c.ga4Property) return { notConnected: true };
  return safely("Google Analytics", () =>
    cached(`ga4:${c.ga4Property}:${days}`, REPORT_TTL, force, async () => {
      const token = await accessToken(c.account);
      const current = { startDate: `${days}daysAgo`, endDate: "yesterday" };
      const previous = { startDate: `${days * 2}daysAgo`, endDate: `${days + 1}daysAgo` };
      const m = (...names) => names.map((name) => ({ name }));
      const d = (...names) => names.map((name) => ({ name }));
      const res = await gfetch("analytics", `https://analyticsdata.googleapis.com/v1beta/properties/${c.ga4Property}:batchRunReports`, {
        method: "POST",
        token,
        body: {
          requests: [
            { dateRanges: [current, previous], metrics: m("activeUsers", "newUsers", "sessions", "screenPageViews", "averageSessionDuration", "engagementRate") },
            { dateRanges: [current], dimensions: d("date"), metrics: m("activeUsers", "sessions"), orderBys: [{ dimension: { dimensionName: "date" } }] },
            { dateRanges: [current], dimensions: d("pagePath"), metrics: m("screenPageViews", "activeUsers"), orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: 10 },
            { dateRanges: [current], dimensions: d("sessionDefaultChannelGroup"), metrics: m("sessions"), orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 8 },
            { dateRanges: [current], dimensions: d("deviceCategory"), metrics: m("activeUsers"), orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }] },
          ],
        },
      });
      const [totals, daily, pages, channels, devices] = res.reports || [];
      const num = (v) => Number(v?.value || 0);
      const totalsFor = (rangeName) => {
        const row = (totals?.rows || []).find((r) => (r.dimensionValues?.[0]?.value || "date_range_0") === rangeName) || (rangeName === "date_range_0" && totals?.rows?.length === 1 ? totals.rows[0] : null);
        const v = row?.metricValues || [];
        return { users: num(v[0]), newUsers: num(v[1]), sessions: num(v[2]), views: num(v[3]), avgSession: num(v[4]), engagement: num(v[5]) };
      };
      return {
        totals: totalsFor("date_range_0"),
        previous: totalsFor("date_range_1"),
        daily: (daily?.rows || []).map((r) => {
          const ymd = r.dimensionValues[0].value;
          return { date: `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`, users: num(r.metricValues[0]), sessions: num(r.metricValues[1]) };
        }),
        pages: (pages?.rows || []).map((r) => ({ page: r.dimensionValues[0].value, views: num(r.metricValues[0]), users: num(r.metricValues[1]) })),
        channels: (channels?.rows || []).map((r) => ({ name: r.dimensionValues[0].value, sessions: num(r.metricValues[0]) })),
        devices: (devices?.rows || []).map((r) => ({ name: r.dimensionValues[0].value, users: num(r.metricValues[0]) })),
      };
    })
  );
}

/* ---------------- PageSpeed Insights ---------------- */

export function pageSpeedUrl(c) {
  return c.psiUrl || process.env.SITE_URL || "";
}

export const isPublicUrl = (url) => /^https?:\/\//i.test(url) && !/^https?:\/\/(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url);

export async function runPageSpeed(strategy) {
  const c = await googleConnection();
  const url = pageSpeedUrl(c);
  if (!isPublicUrl(url)) return { error: "PageSpeed can only test a public website. Enter your live website address under Connect Google → Page to test (or set SITE_URL)." };
  return safely(`PageSpeed (${strategy})`, () =>
    cached(`psi:${strategy}`, 1, true, async () => {
      const params = new URLSearchParams({ url, strategy });
      for (const cat of ["performance", "accessibility", "best-practices", "seo"]) params.append("category", cat);
      if (c.psiKey) params.set("key", c.psiKey);
      const data = await gfetch("pagespeed", `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`);
      const lh = data.lighthouseResult || {};
      const score = (k) => (lh.categories?.[k]?.score == null ? null : Math.round(lh.categories[k].score * 100));
      const audit = (k) => lh.audits?.[k]?.displayValue || "";
      const field = data.loadingExperience?.metrics || {};
      const fm = (k, fmt) => (field[k] ? { value: fmt(field[k].percentile), rating: field[k].category } : null);
      return {
        url: lh.finalDisplayedUrl || lh.finalUrl || url,
        strategy,
        scores: { performance: score("performance"), accessibility: score("accessibility"), bestPractices: score("best-practices"), seo: score("seo") },
        lab: { fcp: audit("first-contentful-paint"), lcp: audit("largest-contentful-paint"), tbt: audit("total-blocking-time"), cls: audit("cumulative-layout-shift"), si: audit("speed-index") },
        field: field && Object.keys(field).length ? {
          overall: data.loadingExperience?.overall_category || "",
          lcp: fm("LARGEST_CONTENTFUL_PAINT_MS", (v) => `${(v / 1000).toFixed(1)} s`),
          inp: fm("INTERACTION_TO_NEXT_PAINT", (v) => `${v} ms`),
          cls: fm("CUMULATIVE_LAYOUT_SHIFT_SCORE", (v) => (v / 100).toFixed(2)),
        } : null,
        opportunities: Object.values(lh.audits || {})
          .filter((a) => a.details?.type === "opportunity" && a.score != null && a.score < 0.9 && a.details.overallSavingsMs > 100)
          .sort((a, b) => b.details.overallSavingsMs - a.details.overallSavingsMs)
          .slice(0, 5)
          .map((a) => ({ title: a.title, saving: `${(a.details.overallSavingsMs / 1000).toFixed(1)} s` })),
      };
    })
  );
}

/* ---------------- Connection test ---------------- */

/** Checks each service and returns a list of { name, ok, message } for the admin. */
export async function testGoogleConnection() {
  const c = await googleConnection();
  const results = [];
  if (!c.account) {
    results.push({ name: "Google sign-in", ok: false, message: c.keyBroken ? "The saved key can't be read (the encryption key changed?). Paste the JSON key again." : "Paste the service-account JSON key first." });
    return results;
  }
  let token;
  try {
    token = await accessToken(c.account);
    results.push({ name: "Google sign-in", ok: true, message: `Signed in as ${c.account.client_email}` });
  } catch (err) {
    results.push({ name: "Google sign-in", ok: false, message: err.message });
    logEvent("warning", "google", `Connection test – sign-in: ${err.message}`, { details: err.details });
    return results;
  }

  if (c.gscProperty) {
    try {
      const sites = await gfetch("searchconsole", "https://www.googleapis.com/webmasters/v3/sites", { token });
      const list = (sites.siteEntry || []).filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
      if (list.includes(c.gscProperty)) results.push({ name: "Search Console", ok: true, message: `Connected to ${c.gscProperty}` });
      else results.push({
        name: "Search Console", ok: false,
        message: list.length
          ? `The account can see ${list.join(", ")} but not “${c.gscProperty}”. Use one of those exactly as written.`
          : `No properties shared yet. In Search Console → Settings → Users and permissions, add ${c.account.client_email}.`,
      });
    } catch (err) {
      results.push({ name: "Search Console", ok: false, message: err.message });
    }
  } else results.push({ name: "Search Console", ok: false, message: "Enter your Search Console property to see search data.", skipped: true });

  if (c.ga4Property) {
    try {
      await gfetch("analytics", `https://analyticsdata.googleapis.com/v1beta/properties/${c.ga4Property}:runReport`, {
        method: "POST", token, body: { dateRanges: [{ startDate: "7daysAgo", endDate: "today" }], metrics: [{ name: "activeUsers" }], limit: 1 },
      });
      results.push({ name: "Google Analytics", ok: true, message: `Connected to property ${c.ga4Property}` });
    } catch (err) {
      results.push({ name: "Google Analytics", ok: false, message: err.message });
    }
  } else results.push({ name: "Google Analytics", ok: false, message: "Enter your GA4 property ID to see visitor data.", skipped: true });

  for (const r of results.filter((x) => !x.ok && !x.skipped)) logEvent("warning", "google", `Connection test – ${r.name}: ${r.message}`);
  return results;
}
