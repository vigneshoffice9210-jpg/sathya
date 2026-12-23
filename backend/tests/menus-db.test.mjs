import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanMenu, MENU_MAX_ITEMS, MENUS } from "../lib/menus.js";
import { dbProblem } from "../lib/db.js";
import { pool } from "../lib/db.js";

test.after(() => pool.end());

test("cleanMenu keeps good links and explains bad ones", () => {
  const errors = [];
  const list = cleanMenu("footer_menu", [
    { label: "About", href: "/about" },
    { label: "", href: "/x" },
    { label: "Evil", href: "javascript:alert(1)" },
    { label: "", href: "" },
    { label: "Hidden", href: "/h", show: false },
  ], errors);
  assert.deepEqual(list.map((i) => i.label), ["About", "Hidden"]);
  assert.equal(list[1].show, false);
  assert.ok(errors.some((e) => /needs a label/.test(e)));
  assert.ok(errors.some((e) => /starting with \//.test(e)));
});

test("cleanMenu enforces limits", () => {
  let errors = [];
  cleanMenu("header_menu", Array.from({ length: MENUS.header_menu.maxShown + 1 }, (_, i) => ({ label: `L${i}`, href: `/l${i}` })), errors);
  assert.ok(errors.some((e) => /at most/.test(e)));
  errors = [];
  cleanMenu("header_menu", [{ label: "A", href: "/a", show: false }], errors);
  assert.ok(errors.some((e) => /at least one/.test(e)));
  errors = [];
  cleanMenu("footer_menu", Array.from({ length: MENU_MAX_ITEMS + 1 }, (_, i) => ({ label: `L${i}`, href: `/l${i}`, show: false })), errors);
  assert.ok(errors.some((e) => /or fewer/.test(e)));
  errors = [];
  assert.deepEqual(cleanMenu("footer_menu", "not a list", errors), []);
});

test("database problems are told apart from other errors", () => {
  assert.equal(dbProblem({ code: "ECONNREFUSED" }), "down");
  assert.equal(dbProblem({ code: "ER_ACCESS_DENIED_ERROR" }), "down");
  assert.equal(dbProblem({ code: "ER_NO_SUCH_TABLE" }), "schema");
  assert.equal(dbProblem({ code: "ER_PARSE_ERROR" }), null);
  assert.equal(dbProblem(new Error("boom")), null);
  assert.equal(dbProblem(undefined), null);
});
