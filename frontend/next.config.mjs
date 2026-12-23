import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The server code (database, auth, mail, chat, admin actions) lives in ../backend.
// Its settings (database login, SMTP, APP_SECRET…) are in backend/.env, loaded here for the website.
const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
for (const file of [".env.local", ".env"]) {
  const full = path.join(projectRoot, "backend", file);
  if (fs.existsSync(full)) {
    process.loadEnvFile(full);
    break;
  }
}

// Let the dev server be opened via 127.0.0.1 or this computer's network IP (e.g. from a phone on the same Wi-Fi).
// Next.js 16 only allows localhost by default and blocks its dev scripts for other addresses.
const lanAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i.address);

const isProd = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy. Inline scripts are needed by Next.js itself and by the tracking snippets;
 * the policy still blocks plugins, <base> hijacking, framing by other sites and form posts to other sites.
 */
function csp({ thirdParty }) {
  const ext = thirdParty ? " https:" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}${ext}`,
    `style-src 'self' 'unsafe-inline'${ext}`,
    "img-src 'self' data: blob: https:",
    `font-src 'self' data:${ext}`,
    `connect-src 'self'${ext}${isProd ? "" : " ws: wss:"}`,
    `frame-src 'self'${ext}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Let Next.js compile files from ../backend as part of the app
  turbopack: { root: projectRoot },
  outputFileTracingRoot: projectRoot,
  // Logo / image uploads from the admin panel are up to 2 MB (plus form overhead)
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  allowedDevOrigins: ["127.0.0.1", ...lanAddresses],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      // Browsers remember to use HTTPS only (sent in production, where the site runs behind HTTPS)
      ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
    ];
    return [
      // Website: Google Tag Manager / Analytics / Ads and the admin's custom code load scripts from other sites
      { source: "/((?!adminportal|media/).*)", headers: [...common, { key: "Content-Security-Policy", value: csp({ thirdParty: true }) }] },
      // Admin panel: only this site's own scripts
      // The address isn't listed in robots.txt (that would advertise it); search engines are told not to index it instead
      { source: "/adminportal/:path*", headers: [...common, { key: "Content-Security-Policy", value: csp({ thirdParty: false }) }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/adminportal", headers: [...common, { key: "Content-Security-Policy", value: csp({ thirdParty: false }) }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Uploaded images set their own sandbox policy in their route
      { source: "/media/:path*", headers: common },
    ];
  },
};

export default nextConfig;
