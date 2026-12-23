import { logEvent } from "@backend/lib/logs";
import { requestInfo } from "@backend/lib/request";

// Receives JavaScript errors from visitors' browsers (components/ErrorReporter.js).
// Limited per IP and overall so it can't be used to flood the log.
const perIp = new Map();
let hourStart = Date.now();
let hourCount = 0;
const PER_IP_PER_10_MIN = 5;
const PER_HOUR = 200;
const NOISE = /ResizeObserver loop|Script error\.?$|chrome-extension:|moz-extension:|safari-extension:|Non-Error promise rejection|Load failed|NetworkError|Failed to fetch|AbortError/i;

const clip = (v, n) => String(v ?? "").slice(0, n);

export async function POST(req) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  let sameSite = false;
  try { sameSite = Boolean(origin && host && new URL(origin).host === host); } catch {}
  if (!sameSite) return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > 8000) return new Response(null, { status: 413 });

  const { ip } = await requestInfo();
  const now = Date.now();
  if (now - hourStart > 3600_000 || perIp.size > 5000) { hourStart = now; hourCount = 0; perIp.clear(); }
  const recent = (perIp.get(ip) || []).filter((t) => now - t < 600_000);
  if (recent.length >= PER_IP_PER_10_MIN || hourCount >= PER_HOUR) return new Response(null, { status: 204 });

  let body;
  try {
    const text = await req.text();
    if (text.length > 8000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return new Response(null, { status: 400 });
  const message = clip(body.message, 300).trim();
  const stack = clip(body.stack, 3000);
  if (!message || NOISE.test(message) || NOISE.test(stack)) return new Response(null, { status: 204 });

  perIp.set(ip, [...recent, now]);
  hourCount++;
  const page = clip(body.page, 300);
  await logEvent("warning", "browser", `Script error in a visitor's browser: ${message}`, {
    path: page.startsWith("/") ? page : null,
    details: [stack, body.source && `Source: ${clip(body.source, 300)}`, `Browser: ${clip(req.headers.get("user-agent"), 200)}`].filter(Boolean).join("\n"),
  });
  return new Response(null, { status: 204 });
}
