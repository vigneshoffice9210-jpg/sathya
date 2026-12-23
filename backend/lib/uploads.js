import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { STORAGE_DIR } from "./paths";
import { hit } from "./guard";

// Uploaded images live outside /public (Next.js only serves files that existed at build time from there)
// and are served by frontend/src/app/media/[name]/route.js.

export const UPLOAD_DIR = path.join(STORAGE_DIR, "uploads");
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const UPLOAD_NAME_RE = /^[a-f0-9]{24}\.(png|jpg|webp|gif|ico)$/;
export const MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif", ico: "image/x-icon" };

// Detect the real type from the file's first bytes (never trust the browser-supplied type or name).
// SVG is deliberately not accepted: it can carry scripts.
function sniff(buf) {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.length > 6 && /^GIF8[79]a$/.test(buf.toString("ascii", 0, 6))) return "gif";
  if (buf.length > 4 && buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return "ico";
  return null;
}

/** True if the form field holds a chosen file (browsers send an empty File when nothing is picked). */
export const hasFile = (file) => file && typeof file === "object" && typeof file.arrayBuffer === "function" && file.size > 0;

/**
 * Saves an uploaded image and returns { url } or { error }.
 * @param {File} file  value of a <input type="file"> field
 */
export async function saveImageUpload(file, { allowIco = false } = {}) {
  if (!hasFile(file)) return { error: "No file was chosen." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "Images must be 2 MB or smaller." };
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(buf);
  if (!ext || (ext === "ico" && !allowIco)) return { error: "Upload a PNG, JPG, WEBP or GIF image." };
  // Only signed-in team members upload, but a stolen session shouldn't be able to fill the disk
  if (!(await hit("uploads:hour", 200, 3600)).ok) return { error: "Too many images were uploaded in the last hour. Please try again later." };
  const name = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
  return { url: `/media/${name}` };
}
