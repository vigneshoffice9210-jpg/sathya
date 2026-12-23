import { headers } from "next/headers";

const clean = (v) => String(v || "").trim().replace(/^::ffff:/, "").slice(0, 45);

/**
 * Client IP and user agent, used for sign-in throttling, form limits and the activity log.
 *
 * X-Forwarded-For is a list: "<what the browser claims>, ..., <what our proxy saw>".
 * Reverse proxies (Nginx proxy_add_x_forwarded_for, Apache, load balancers) APPEND the real address,
 * so the last entry is the trustworthy one; anything before it can be typed by the visitor.
 * Next.js fills the header with the socket address only when it is missing.
 * In production always run behind a reverse proxy (see README → Production).
 *
 * TRUSTED_PROXY_HOPS (in .env, default 1) = how many proxies you run in front of the app, each appending
 * one address. Behind a CDN plus Nginx set it to 2, so the CDN's own address isn't taken for the visitor's.
 */
const HOPS = Math.min(Math.max(Number.parseInt(process.env.TRUSTED_PROXY_HOPS || "1", 10) || 1, 1), 5);

export async function requestInfo() {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") || "").split(",").map(clean).filter(Boolean);
  const ip = chain.at(-Math.min(HOPS, chain.length)) || clean(h.get("x-real-ip")) || "unknown";
  const userAgent = (h.get("user-agent") || "").slice(0, 255);
  return { ip, userAgent };
}
