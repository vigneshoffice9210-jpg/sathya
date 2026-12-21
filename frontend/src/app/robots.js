import { absoluteUrl } from "@backend/lib/site";

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
