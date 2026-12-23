import crypto from "node:crypto";

// Time-based one-time codes (RFC 6238), as used by Google Authenticator, Microsoft Authenticator, Authy, 1Password…
// 6 digits, a new code every 30 seconds, HMAC-SHA1 – the settings every authenticator app supports.

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const STEP_SECONDS = 30;
const DIGITS = 6;
const DRIFT_STEPS = 1; // also accept the previous and next code, for phones whose clock is a little off

export function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text) {
  const clean = String(text || "").toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error("Invalid base32 character");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new random secret (160 bits, as RFC 4226 recommends), base32 for authenticator apps. */
export const generateSecret = () => base32Encode(crypto.randomBytes(20));

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

/** The code for one 30-second step. */
export function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 15;
  const num = (mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(num).padStart(DIGITS, "0");
}

/**
 * Checks a typed code. Returns the step it matched (save it as the "last used step"), or null.
 * A code can only be used once: steps at or before `lastStep` are refused, so a code seen over
 * someone's shoulder can't be replayed.
 */
export function verifyCode(secret, input, { lastStep = 0, now = Date.now() } = {}) {
  const code = String(input || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code) || !secret) return null;
  const step = currentStep(now);
  for (let d = -DRIFT_STEPS; d <= DRIFT_STEPS; d++) {
    const s = step + d;
    if (s <= Number(lastStep)) continue;
    const expected = codeAt(secret, s);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return s;
  }
  return null;
}

/** Link the QR code holds: authenticator apps read the account name, issuer and secret from it. */
export function otpauthUrl(secret, account, issuer) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(DIGITS), period: String(STEP_SECONDS) });
  return `otpauth://totp/${label}?${params}`;
}

/* ---------- Recovery codes: for when the phone is lost ---------- */

/** Ten one-time codes like "7KQ4-M2XD". Only their hashes are stored. */
export function generateRecoveryCodes(count = 10) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I to avoid misreading
  return Array.from({ length: count }, () => {
    const bytes = crypto.randomBytes(8);
    const chars = [...bytes].map((b) => alphabet[b & 31]).join("");
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
}

export const normalizeRecoveryCode = (input) => String(input || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashRecoveryCode = (input) => crypto.createHash("sha256").update(`recovery:${normalizeRecoveryCode(input)}`).digest("hex");
export const looksLikeRecoveryCode = (input) => /^[A-Z0-9]{8}$/.test(normalizeRecoveryCode(input));
