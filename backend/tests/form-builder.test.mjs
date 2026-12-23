import { test } from "node:test";
import assert from "node:assert/strict";
import { fillTemplate, keyFromLabel, normalizeFields, readValues, slugify, TEMPLATES, validateField, validateSubmission } from "../lib/form-builder.js";

const f = (type, extra = {}) => ({ type, key: "k", label: "Field", required: true, options: [], ...extra });

test("every template is valid", () => {
  for (const [name, t] of Object.entries(TEMPLATES)) {
    const { errors } = normalizeFields(t.fields());
    assert.deepEqual(errors, [], name);
  }
});

test("normalizeFields rejects bad definitions", () => {
  assert.ok(normalizeFields("nope").errors.length);
  assert.ok(normalizeFields([{ type: "select", label: "Pick", options: ["one"] }]).errors.some((e) => /two options/.test(e)));
  assert.ok(normalizeFields([{ type: "evil", label: "x" }]).errors.length);
  const { fields } = normalizeFields([{ type: "select", label: "Region", options: ["A", "", "A", "B"] }]);
  assert.deepEqual(fields[0].options, ["A", "B"]);
  // keys are unique and safe even when labels collide
  const two = normalizeFields([{ type: "text", label: "Name" }, { type: "text", label: "Name" }]).fields;
  assert.notEqual(two[0].key, two[1].key);
  assert.ok(two.every((x) => /^[a-z][a-z0-9_]*$/.test(x.key)));
});

test("too many fields is refused", () => {
  const many = Array.from({ length: 41 }, (_, i) => ({ type: "text", label: `Q${i}` }));
  assert.ok(normalizeFields(many).errors.length);
});

test("required fields", () => {
  assert.match(validateField(f("text"), ""), /fill in/);
  assert.match(validateField(f("text"), "   "), /fill in/);
  assert.match(validateField(f("select", { options: ["a", "b"] }), ""), /choose an option/);
  assert.match(validateField(f("checkbox"), false), /tick/);
  assert.equal(validateField(f("text", { required: false }), ""), "");
  assert.equal(validateField({ type: "heading", label: "Hi" }, undefined), "");
});

test("email, phone, url", () => {
  assert.match(validateField(f("email"), "ravi@"), /valid email/);
  assert.match(validateField(f("email"), `${"a".repeat(190)}@x.com`), /valid email/);
  assert.equal(validateField(f("email"), "ravi@example.com"), "");
  assert.equal(validateField(f("tel", { phone: "in" }), "+91 98765 43210"), "");
  assert.equal(validateField(f("tel", { phone: "in" }), "09876543210"), "");
  assert.match(validateField(f("tel", { phone: "in" }), "12345 67890"), /10-digit/);
  assert.match(validateField(f("tel"), "12ab"), /digits only/);
  assert.match(validateField(f("tel"), "123"), /7 to 15/);
  assert.equal(validateField(f("url"), "https://example.com/page"), "");
  assert.match(validateField(f("url"), "javascript:alert(1)"), /https/);
});

test("numbers", () => {
  const n = f("number", { min: "1", max: "50" });
  assert.equal(validateField(n, "12"), "");
  assert.match(validateField(n, "0"), /1 or more/);
  assert.match(validateField(n, "80"), /50 or less/);
  for (const bad of ["abc", "1e5", "NaN", "Infinity", "12abc", "--1"]) assert.match(validateField(n, bad), /number/, bad);
});

test("dates: format, impossible dates, future/past rules", () => {
  const d = f("date");
  assert.equal(validateField(d, "2026-06-15"), "");
  for (const bad of ["15-06-2026", "2026-13-01", "2026-02-31", "2026-04-31", "1800-01-01", "2026-6-1"]) {
    assert.match(validateField(d, bad), /valid date/, bad);
  }
  assert.equal(validateField(d, "2028-02-29"), ""); // leap year
  assert.match(validateField(f("date", { dateRule: "future" }), "2000-01-01"), /later/);
  assert.match(validateField(f("date", { dateRule: "past" }), "2099-01-01"), /earlier/);
});

test("choices must come from the list (no forged values)", () => {
  const sel = f("select", { options: ["North", "South"] });
  assert.equal(validateField(sel, "South"), "");
  assert.match(validateField(sel, "<script>"), /options shown/);
  const cb = f("checkboxes", { options: ["a", "b", "c"], minLength: "1", maxLength: "2" });
  assert.equal(validateField(cb, ["a"]), "");
  assert.match(validateField(cb, ["a", "x"]), /options shown/);
  assert.match(validateField(cb, ["a", "b", "c"]), /no more than 2/);
  assert.match(validateField(cb, "a"), /at least one/); // a string where a list is expected
});

test("text length and patterns", () => {
  assert.match(validateField(f("text", { minLength: "5" }), "abc"), /at least 5/);
  assert.match(validateField(f("text", { maxLength: "5" }), "abcdef"), /under 5/);
  assert.match(validateField(f("text", { pattern: "letters" }), "Ravi 123"), /letters only/);
  assert.equal(validateField(f("text", { pattern: "letters" }), "Ravi Kumar"), "");
  assert.equal(validateField(f("text", { pattern: "pincode" }), "600001"), "");
  assert.match(validateField(f("text", { pattern: "pincode" }), "012345"), /PIN/);
  assert.equal(validateField(f("text", { pattern: "gstin" }), "33ABCDE1234F1Z5"), "");
});

test("validateSubmission returns one error per bad field", () => {
  const fields = normalizeFields(TEMPLATES.contact.fields()).fields;
  const { errors, ok } = validateSubmission(fields, {});
  assert.equal(ok, false);
  assert.ok(Object.keys(errors).length >= 3);
  const good = Object.fromEntries(fields.filter((x) => x.required).map((x) => [x.key,
    x.type === "email" ? "a@b.co" : x.type === "tel" ? "9876543210" : x.type === "checkbox" ? true : x.options?.length ? x.options[0] : "A long enough answer for any rule here."]));
  assert.deepEqual(validateSubmission(fields, good).errors, {});
});

test("keys, slugs, templates", () => {
  assert.equal(keyFromLabel("Full name"), "full_name");
  assert.equal(keyFromLabel("Full name", new Set(["full_name"])), "full_name_2");
  assert.match(keyFromLabel("123 ???"), /^[a-z]/);
  assert.equal(slugify("Quote Request!"), "quote-request");
  // unknown placeholders are blanked so emails never show raw {braces}
  assert.equal(fillTemplate("Hi {name}, {missing}", { name: "Ravi" }), "Hi Ravi, ");
  assert.equal(fillTemplate("{name}", { name: "{email}" }), "{email}"); // no double expansion
});

test("numbers too large to be real are refused", () => {
  const n = f("number", { min: "", max: "", integer: false });
  assert.equal(validateField(n, "1".repeat(400)), "Enter a number.");
  assert.equal(validateField(n, "123456789012345678901"), "Enter a number.");
  assert.equal(validateField(n, "12345.5"), "");
  assert.equal(validateField(n, "1e5"), "Enter a number.");
  assert.equal(validateField(n, "0x10"), "Enter a number.");
});

test("multiple choice: repeating one option doesn't count as several", () => {
  const c = f("checkboxes", { options: ["A", "B", "C"], minLength: "2", maxLength: "" });
  assert.match(validateField(c, ["A", "A", "A"]), /at least 2/);
  assert.equal(validateField(c, ["A", "B"]), "");
  const values = readValues([c], () => "", () => ["A", "A", " B ", "", "B"]);
  assert.deepEqual(values.k, ["A", "B"]);
  const many = readValues([c], () => "", () => Array.from({ length: 500 }, (_, i) => `x${i}`));
  assert.equal(many.k.length, 50, "a flood of values is cut short before checking");
});
