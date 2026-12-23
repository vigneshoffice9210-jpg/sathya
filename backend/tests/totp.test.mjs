import { test } from "node:test";
import assert from "node:assert/strict";
import {
  base32Decode, base32Encode, codeAt, currentStep, generateRecoveryCodes, generateSecret, hashRecoveryCode,
  looksLikeRecoveryCode, otpauthUrl, verifyCode,
} from "../lib/totp.js";

// RFC 6238 appendix B: SHA-1 secret "12345678901234567890" (last 6 of the 8-digit values)
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));
const at = (seconds) => Math.floor(seconds / 30);

test("base32 round-trips and matches the RFC secret", () => {
  assert.equal(RFC_SECRET, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.equal(base32Decode(RFC_SECRET).toString(), "12345678901234567890");
  assert.equal(base32Decode("gezd gnbv-gy3t qojq").toString(), "1234567890", "spaces, dashes and lower case are fine");
  assert.throws(() => base32Decode("ABC1"));
  const s = generateSecret();
  assert.match(s, /^[A-Z2-7]{32}$/);
  assert.notEqual(generateSecret(), s);
});

test("codes match the RFC 6238 test vectors", () => {
  assert.equal(codeAt(RFC_SECRET, at(59)), "287082");
  assert.equal(codeAt(RFC_SECRET, at(1111111109)), "081804");
  assert.equal(codeAt(RFC_SECRET, at(1111111111)), "050471");
  assert.equal(codeAt(RFC_SECRET, at(1234567890)), "005924");
  assert.equal(codeAt(RFC_SECRET, at(2000000000)), "279037");
});

test("verifyCode accepts the current code and one step either side, nothing further", () => {
  const now = 1_800_000_000_000;
  const step = currentStep(now);
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step), { now }), step);
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step - 1), { now }), step - 1);
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step + 1), { now }), step + 1);
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step - 2), { now }), null);
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step + 2), { now }), null);
  assert.equal(verifyCode(RFC_SECRET, ` ${codeAt(RFC_SECRET, step).slice(0, 3)} ${codeAt(RFC_SECRET, step).slice(3)} `, { now }), step, "spaces ignored");
});

test("a code can't be used twice, or after a newer one", () => {
  const now = 1_800_000_000_000;
  const step = currentStep(now);
  const code = codeAt(RFC_SECRET, step);
  assert.equal(verifyCode(RFC_SECRET, code, { now, lastStep: step }), null, "same code again");
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step - 1), { now, lastStep: step }), null, "older code after a newer one");
  assert.equal(verifyCode(RFC_SECRET, codeAt(RFC_SECRET, step + 1), { now, lastStep: step }), step + 1, "the next code still works");
});

test("junk codes are refused without errors", () => {
  for (const bad of ["", "12345", "1234567", "abcdef", "12345a", null, undefined, "١٢٣٤٥٦"]) {
    assert.equal(verifyCode(RFC_SECRET, bad), null, String(bad));
  }
  assert.equal(verifyCode("", "123456"), null, "no secret");
});

test("otpauth link has what authenticator apps need", () => {
  const url = new URL(otpauthUrl("ABCDEF", "me@example.com", "Sathya admin"));
  assert.equal(url.protocol, "otpauth:");
  assert.equal(url.host, "totp");
  assert.equal(decodeURIComponent(url.pathname), "/Sathya admin:me@example.com");
  assert.equal(url.searchParams.get("secret"), "ABCDEF");
  assert.equal(url.searchParams.get("issuer"), "Sathya admin");
  assert.equal(url.searchParams.get("digits"), "6");
  assert.equal(url.searchParams.get("period"), "30");
});

test("recovery codes: 10 unique, readable, matched however they're typed", () => {
  const codes = generateRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const c of codes) {
    assert.match(c, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.ok(looksLikeRecoveryCode(c));
    assert.equal(hashRecoveryCode(c.toLowerCase().replace("-", " ")), hashRecoveryCode(c));
  }
  assert.notEqual(hashRecoveryCode(codes[0]), hashRecoveryCode(codes[1]));
  assert.equal(looksLikeRecoveryCode("123456"), false, "an app code isn't taken for a recovery code");
});
