import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { pool, query } from "../lib/db.js";
import { checkFormToken, formToken, formTokenProblem, FORM_MAX_MS, FORM_MIN_MS, hit, safeDisplayName } from "../lib/guard.js";
import { sameSignature, sign } from "../lib/secret.js";
import { csvCell, toCsv } from "../lib/csv.js";
import { personName } from "../lib/mail.js";

// Rate-limit rows written by this file only, removed afterwards
const PREFIX = `test:${crypto.randomBytes(4).toString("hex")}:`;
test.after(async () => {
  await query("DELETE FROM rate_limits WHERE rl_key LIKE ?", [`${PREFIX}%`]);
  await pool.end();
});

/* ---------- Signed form tokens ---------- */

test("a fresh token is too fast, a few seconds later it's fine, after a day it's stale", () => {
  const now = Date.now();
  const t = formToken(now);
  assert.equal(checkFormToken(t, now), "fast");
  assert.equal(checkFormToken(t, now + FORM_MIN_MS - 1), "fast");
  assert.equal(checkFormToken(t, now + FORM_MIN_MS), "ok");
  assert.equal(checkFormToken(t, now + 60_000), "ok");
  assert.equal(checkFormToken(t, now + FORM_MAX_MS + 1), "stale");
});

test("forged, edited or missing tokens are rejected", () => {
  const now = Date.now();
  const t = formToken(now - 10_000);
  const [time, sig] = t.split(".");
  assert.equal(checkFormToken("", now), "missing");
  assert.equal(checkFormToken(undefined, now), "missing");
  assert.equal(checkFormToken("hello", now), "bad");
  assert.equal(checkFormToken(`${Number(time) - 60_000}.${sig}`, now), "bad", "an older time with the old signature");
  assert.equal(checkFormToken(`${time}.${sig.slice(0, -1)}${sig.at(-1) === "A" ? "B" : "A"}`, now), "bad", "one character changed");
  assert.equal(checkFormToken(`${time}.${"x".repeat(32)}`, now), "bad");
  assert.equal(checkFormToken(`${time}.${sig}.extra`, now), "bad");
  assert.equal(checkFormToken({ toString: () => t }, now + 10_000), "ok", "only the text value counts");
});

test("formTokenProblem: bots get a fake success, people get a message", () => {
  assert.deepEqual(formTokenProblem(""), { fake: true });
  assert.deepEqual(formTokenProblem("1234567890123.forgedforgedforgedforged"), { fake: true });
  assert.equal(formTokenProblem(formToken(Date.now() - 10_000)), null);
  const fast = formTokenProblem(formToken());
  assert.equal(fast.ok, false);
  assert.match(fast.message, /quick/i);
  const stale = formTokenProblem(formToken(Date.now() - FORM_MAX_MS - 5000));
  assert.equal(stale.renew, true);
});

test("signatures depend on the text and compare safely", () => {
  assert.equal(sign("a"), sign("a"));
  assert.notEqual(sign("a"), sign("b"));
  assert.equal(sign("a").length, 32);
  assert.equal(sameSignature(sign("a"), sign("a")), true);
  assert.equal(sameSignature(sign("a"), sign("b")), false);
  assert.equal(sameSignature(sign("a"), "short"), false);
  assert.equal(sameSignature(undefined, sign("a")), false);
});

/* ---------- Atomic rate limits (needs MySQL) ---------- */

test("hit() counts per key and stops at the limit", async () => {
  const key = `${PREFIX}seq`;
  const results = [];
  for (let i = 0; i < 4; i++) results.push(await hit(key, 3, 3600));
  assert.deepEqual(results.map((r) => r.count), [1, 2, 3, 4]);
  assert.deepEqual(results.map((r) => r.ok), [true, true, true, false]);
  assert.ok(results[3].retryAfter > 0 && results[3].retryAfter <= 3600);
  const other = await hit(`${PREFIX}other`, 3, 3600);
  assert.equal(other.count, 1, "another key has its own counter");
});

test("hit() can't be raced: 20 parallel requests, exactly 5 allowed", async () => {
  const key = `${PREFIX}race`;
  const results = await Promise.all(Array.from({ length: 20 }, () => hit(key, 5, 3600)));
  assert.equal(results.filter((r) => r.ok).length, 5);
  assert.deepEqual(results.map((r) => r.count).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
});

test("hit() trims very long keys instead of failing", async () => {
  const r = await hit(`${PREFIX}${"k".repeat(400)}`, 2, 60);
  assert.equal(r.ok, true);
  assert.equal(r.count, 1);
});

/* ---------- Email header and spreadsheet safety ---------- */

test("safeDisplayName can't add a second address or header", () => {
  assert.equal(safeDisplayName("Asha Rao"), "Asha Rao");
  for (const evil of ['x" <evil@spam.com>, "y', "a\r\nBcc: evil@spam.com", "a@b.com; c@d.com", "Name (comment) [x]"]) {
    const out = safeDisplayName(evil);
    assert.doesNotMatch(out, /[\r\n,;:@<>"()[\]\\]/, evil);
  }
  assert.equal(safeDisplayName("x".repeat(200)).length, 80);
  assert.equal(safeDisplayName(null), "");
});

test("personName only lets real-looking names into thank-you emails", () => {
  assert.equal(personName("Asha Rao"), "Asha Rao");
  assert.equal(personName("  José   O'Neil-Smith "), "José O'Neil-Smith");
  assert.equal(personName("தமிழ் செல்வன்"), "தமிழ் செல்வன்");
  assert.equal(personName("Dr. K. Rao"), "Dr. K. Rao");
  for (const spam of ["Visit http://spam.example", "Cheap pills at spam.com", "WIN $1000 now!!!", "<b>Hi</b>", "123", "x".repeat(80), ""]) {
    assert.equal(personName(spam), "", spam);
  }
});

test("CSV cells can't run formulas in a spreadsheet", () => {
  assert.equal(csvCell("hello"), '"hello"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  for (const f of ["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", "\r=1"]) assert.ok(csvCell(f).startsWith(`"'`), JSON.stringify(f));
  assert.equal(csvCell(null), '""');
  assert.equal(toCsv([["a", "b"], ["=c", "d"]]), '\uFEFF"a","b"\r\n"\'=c","d"');
});
