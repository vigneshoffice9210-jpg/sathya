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
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
