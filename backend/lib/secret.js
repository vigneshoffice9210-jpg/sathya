// Encrypts secrets stored in the database (e.g. the SMTP password) with AES-256-GCM.
// The key never goes into the database or git: it comes from APP_SECRET in backend/.env, or is generated once
// into backend/storage/secret.key (git-ignored). Back that file up with the database, or set APP_SECRET.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { STORAGE_DIR } from "./paths";

const PREFIX = "enc:v1:";
const KEY_FILE = path.join(STORAGE_DIR, "secret.key");
let cachedKey = null;

function key() {
  if (cachedKey) return cachedKey;
  let material = process.env.APP_SECRET;
  if (!material) {
    if (!fs.existsSync(KEY_FILE)) {
      fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
      fs.writeFileSync(KEY_FILE, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    }
    material = fs.readFileSync(KEY_FILE, "utf8").trim();
  }
  cachedKey = crypto.createHash("sha256").update(material).digest();
  return cachedKey;
}

export function encryptSecret(plain) {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Returns the plain text, or "" if the value can't be decrypted (e.g. the key changed). */
export function decryptSecret(stored) {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored; // legacy plain value
  try {
    const buf = Buffer.from(stored.slice(PREFIX.length), "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

/** Signs a short text (e.g. a form timestamp) with a key derived from the app secret. */
export function sign(text) {
  return crypto.createHmac("sha256", crypto.createHash("sha256").update(Buffer.concat([key(), Buffer.from("sign:v1")])).digest())
    .update(String(text))
    .digest("base64url")
    .slice(0, 32);
}

/** Constant-time comparison of two signatures. */
export function sameSignature(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
