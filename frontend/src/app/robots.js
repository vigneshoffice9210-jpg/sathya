import { absoluteUrl } from "@backend/lib/site";

export default function robots() {
  return {
    // The admin address is deliberately not listed here (robots.txt is public); admin pages send X-Robots-Tag: noindex
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
