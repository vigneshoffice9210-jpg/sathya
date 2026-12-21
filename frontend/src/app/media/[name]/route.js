import fs from "node:fs/promises";
import path from "node:path";
import { MIME, UPLOAD_DIR, UPLOAD_NAME_RE } from "@backend/lib/uploads";

// Serves images uploaded from the admin panel (logo, blog covers, service images).
export async function GET(_request, { params }) {
  const { name } = await params;
  if (!UPLOAD_NAME_RE.test(name)) return new Response("Not found", { status: 404 });
  try {
    const file = await fs.readFile(path.join(UPLOAD_DIR, name));
    return new Response(file, {
      headers: {
        "Content-Type": MIME[name.split(".").pop()],
        // File names are random and never reused, so browsers may cache them for a year.
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
