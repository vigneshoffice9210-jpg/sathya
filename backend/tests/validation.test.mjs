import { test } from "node:test";
import assert from "node:assert/strict";
import { EMAIL_RE, slugify, validateEnquiry, validatePassword } from "../lib/validation.js";
import { isSafeHref, parseMenu, safeNext } from "../lib/format.js";
import { checked, int, istInputToDate, dateToIstInput, isImageUrl } from "../lib/form.js";

const fd = (obj) => { const f = new FormData(); for (const [k, v] of Object.entries(obj)) f.append(k, v); return f; };

test("email format", () => {
  for (const ok of ["a@b.co", "first.last+tag@sub.example.in"]) assert.ok(EMAIL_RE.test(ok), ok);
  for (const bad of ["", "a@b", "a b@c.com", "@c.com", "a@.c", "a@b.c"]) assert.ok(!EMAIL_RE.test(bad), bad);
});

test("password policy", () => {
  assert.match(validatePassword("short1"), /10 characters/);
  assert.match(validatePassword("onlyletterslong"), /letters and numbers/);
  assert.match(validatePassword("1234567890123"), /letters and numbers/);
  assert.match(validatePassword("a1".repeat(40)), /72/);
  assert.equal(validatePassword("Correct-horse-42"), "");
});

test("slugify handles unicode, symbols and empty results", () => {
  assert.equal(slugify("Hello, World!"), "hello-world");
  assert.equal(slugify("  Café Déjà vu  "), "cafe-deja-vu");
  assert.equal(slugify("---"), "");
  assert.equal(slugify("தமிழ்"), "");
  assert.ok(slugify("x".repeat(500)).length <= 120);
});

test("enquiry validation", () => {
  const errs = validateEnquiry({ name: "", email: "bad", phone: "", service: "", message: "short" });
  assert.ok(errs.name && errs.email && errs.message);
  const ok = validateEnquiry({ name: "Ravi Kumar", email: "ravi@example.com", phone: "9876543210", service: "Website", message: "We need a new website for our clinic please.", consent: true });
  assert.deepEqual(ok, {});
});

test("safe links: no javascript:, no protocol-relative, no open redirects", () => {
  assert.ok(isSafeHref("/about"));
  assert.ok(isSafeHref("https://example.com/x"));
  assert.ok(isSafeHref("mailto:a@b.co"));
  for (const bad of ["javascript:alert(1)", "//evil.com", "http ://x", "data:text/html,1", "", " /about"]) assert.ok(!isSafeHref(bad), bad);
  assert.equal(safeNext("/adminportal/blog"), "/adminportal/blog");
  for (const bad of ["https://evil.com", "//evil.com", "/admin@evil", "/blog", undefined]) {
    assert.ok(safeNext(bad) === "/adminportal" || safeNext(bad).startsWith("/adminportal"), String(bad));
  }
  assert.equal(safeNext("//evil.com"), "/adminportal");
});

test("menus: bad JSON falls back, unsafe links dropped, show flag kept", () => {
  assert.deepEqual(parseMenu("not json", '[{"label":"Home","href":"/"}]'), [{ label: "Home", href: "/", show: true }]);
  const m = parseMenu(JSON.stringify([
    { label: "A", href: "/a", show: false },
    { label: "Evil", href: "javascript:alert(1)" },
    { label: "", href: "/x" },
    { label: "B".repeat(80), href: "/b" },
    "junk",
  ]));
  assert.deepEqual(m.map((i) => [i.label.length, i.href, i.show]), [[1, "/a", false], [40, "/b", true]]);
});

test("form helpers", () => {
  assert.equal(int(fd({ n: "12" }), "n"), 12);
  for (const bad of ["abc", "", "1e9999"]) assert.ok(int(fd({ n: bad }), "n") == null || Number.isFinite(int(fd({ n: bad }), "n")), bad);
  assert.ok(checked(fd({ c: "on" }), "c"));
  assert.ok(!checked(fd({}), "c"));
  assert.ok(isImageUrl("") && isImageUrl("/media/a.png") && isImageUrl("https://x.y/a.png"));
  assert.ok(!isImageUrl("javascript:alert(1)") && !isImageUrl("//evil.com/a.png"));
  const d = istInputToDate("2026-12-23T10:30");
  assert.equal(d.toISOString(), "2026-12-23T05:00:00.000Z");
  assert.equal(dateToIstInput(d), "2026-12-23T10:30");
  assert.equal(istInputToDate("garbage"), null);
});

test("whole numbers from forms stay inside MySQL's INT range; display order is clamped", async () => {
  const { int, sortOrder } = await import("../lib/form.js");
  const fd = (v) => ({ get: () => v });
  assert.equal(int(fd("42"), "x"), 42);
  assert.equal(int(fd("-7"), "x"), -7);
  assert.equal(int(fd("99999999999"), "x"), null);
  assert.equal(int(fd("abc"), "x"), null);
  assert.equal(int(fd(null), "x"), null);
  assert.equal(sortOrder(fd("99999999999")), 0, "out of INT range counts as empty");
  assert.equal(sortOrder(fd("12000")), 9999);
  assert.equal(sortOrder(fd("-12000")), -9999);
  assert.equal(sortOrder(fd("")), 0);
});
