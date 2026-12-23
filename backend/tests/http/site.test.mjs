// HTTP tests against a running site: BASE_URL=http://localhost:3000 npm run test:http
// They only read pages and send requests that are refused or ignored, so they leave no data behind.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ORIGIN = new URL(BASE).origin;
const get = (path, init = {}) => fetch(BASE + path, { redirect: "manual", ...init });
const post = (path, body, headers = {}) =>
  fetch(BASE + path, { method: "POST", redirect: "manual", headers: { "content-type": "application/json", origin: ORIGIN, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

test.before(async () => {
  try {
    await fetch(BASE, { method: "HEAD" });
  } catch {
    throw new Error(`Nothing is answering at ${BASE}. Start the site first (npm run dev or npm start in frontend), or set BASE_URL.`);
  }
});

/* ---------- Public pages ---------- */

test("public pages load", async () => {
  for (const path of ["/", "/about", "/services", "/blog", "/contact", "/process", "/why-us", "/robots.txt", "/sitemap.xml"]) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
  }
});

test("unknown addresses give a 404 page, not an error", async () => {
  for (const path of ["/this-page-does-not-exist", "/blog/nope-nope", "/services/nope", "/services/web-development/nope", "/forms/nope"]) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
  }
});

test("odd addresses don't crash the custom page route", async () => {
  for (const path of ["/..%2f..%2fetc%2fpasswd", `/${"a".repeat(300)}`, "/UPPER-case", "/a%00b", "/%F0%9F%98%80"]) {
    const res = await get(path);
    assert.ok([400, 404].includes(res.status), `${path} → ${res.status}`);
  }
});

test("a broken %-escape gets a bare error with no details (Next.js answers before the site's code)", async () => {
  const res = await get("/about%E0%A4");
  assert.ok(res.status >= 400);
  assert.doesNotMatch(await res.text(), /at \w+ \(|node_modules|[A-Z]:\\|\/home\//, "no stack trace or file paths");
});

/* ---------- Security headers ---------- */

test("security headers on the website", async () => {
  const res = await get("/");
  const h = res.headers;
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.ok(h.get("referrer-policy"));
  assert.ok(h.get("permissions-policy"));
  const csp = h.get("content-security-policy") || "";
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors"]) assert.ok(csp.includes(d), `CSP has ${d}`);
  assert.equal(h.get("x-powered-by"), null, "framework not advertised");
});

test("admin pages get the strict policy (no outside scripts)", async () => {
  const res = await get("/adminportal");
  assert.equal(res.status, 200);
  const csp = res.headers.get("content-security-policy") || "";
  const script = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("script-src")) || "";
  assert.ok(script, "has script-src");
  assert.ok(!/\shttps:(\s|$)/.test(script), `admin script-src must not allow any https: site: ${script}`);
  assert.match(res.headers.get("x-frame-options") || "", /SAMEORIGIN|DENY/i);
});

/* ---------- Signed-in areas refuse anonymous visitors ---------- */

test("admin pages send anonymous visitors to the sign-in page", async () => {
  // /adminportal itself shows the sign-in form; deeper pages send you there, remembering where you were going
  const home = await get("/adminportal");
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Sign in to the admin panel/);
  for (const path of ["/adminportal/blog", "/adminportal/settings", "/adminportal/users", "/adminportal/menus", "/adminportal/forms"]) {
    const res = await get(path);
    assert.ok([302, 303, 307, 308].includes(res.status), `${path} → ${res.status}`);
    const to = new URL(res.headers.get("location") || "", BASE);
    assert.equal(to.pathname, "/adminportal", path);
    assert.equal(to.searchParams.get("next"), path);
  }
});

test("admin APIs and downloads refuse anonymous requests", async () => {
  for (const path of ["/adminportal/api/badges", "/adminportal/api/chat", "/adminportal/api/live-chat", "/adminportal/api/forms/1/export", "/adminportal/subscribers/export"]) {
    const res = await get(path);
    assert.ok([401, 403, 307, 308].includes(res.status), `${path} → ${res.status}`);
    const text = await res.text();
    assert.doesNotMatch(text, /@|password|smtp/i, `${path} leaks nothing`);
  }
});

test("a made-up session cookie is not accepted", async () => {
  const res = await get("/adminportal/api/badges", { headers: { cookie: "sathya_admin=" + "a".repeat(64) } });
  assert.ok([401, 403].includes(res.status), `→ ${res.status}`);
});

/* ---------- Form tokens and bot protection ---------- */

test("form token endpoint gives a fresh, uncached token", async () => {
  const a = await get("/api/form-token");
  assert.equal(a.status, 200);
  assert.match(a.headers.get("cache-control") || "", /no-store/);
  const { token } = await a.json();
  assert.match(token, /^\d{13}\.[\w-]{32}$/);
});

test("website chat refuses other sites, wrong content types and junk bodies", async () => {
  assert.equal((await post("/api/live-chat", { action: "start" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post("/api/live-chat", { action: "start" }, { origin: "" })).status, 403);
  assert.equal((await post("/api/live-chat", "action=start", { "content-type": "application/x-www-form-urlencoded" })).status, 415);
  for (const junk of ["not json", "null", "[]", "42", '"text"']) {
    const res = await post("/api/live-chat", junk);
    assert.equal(res.status, 400, `body ${junk} → ${res.status}`);
  }
  const res = await post("/api/live-chat", { action: "launch-missiles" });
  assert.ok([400, 403].includes(res.status));
});

test("a chat started by a script without a real token pretends to work but saves nothing", async () => {
  const res = await post("/api/live-chat", { action: "start", name: "Bot", email: "bot@example.com", message: "spam", ft: "1700000000000.forgedforgedforgedforgedforged" });
  if (res.status === 403) return; // chat switched off in settings
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.ok, true);
  assert.deepEqual(data.messages, []);
  assert.equal(res.headers.get("set-cookie"), null, "no chat cookie was given");
});

test("a chat started too quickly after the token is asked to try again", async () => {
  const { token } = await (await get("/api/form-token")).json();
  const res = await post("/api/live-chat", { action: "start", name: "Quick", email: "quick@example.com", message: "hi", ft: token });
  if (res.status === 403) return;
  assert.equal(res.status, 400);
  assert.match((await res.json()).message, /quick/i);
});

/* ---------- Browser error reports ---------- */

test("browser error reports: other sites, huge or junk bodies are refused", async () => {
  assert.equal((await post("/api/client-error", { message: "x" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post("/api/client-error", { message: "x" }, { origin: "not a url" })).status, 403);
  assert.equal((await post("/api/client-error", { message: "x".repeat(9000) })).status, 413);
  for (const junk of ["nope", "null", "[1,2]"]) assert.equal((await post("/api/client-error", junk)).status, 400, junk);
  assert.equal((await post("/api/client-error", { message: "ResizeObserver loop limit exceeded" })).status, 204, "known noise is dropped");
});

/* ---------- Uploaded images ---------- */

test("the image route only serves uploaded images", async () => {
  for (const path of ["/media/..%2f..%2f.env", "/media/..%5c..%5c.env", "/media/secret.key", "/media/abc.svg", "/media/x.png%00.js"]) {
    const res = await get(path);
    assert.ok([400, 404].includes(res.status), `${path} → ${res.status}`);
  }
  // "/media/%2e%2e" is normalised to "/" by the URL rules: it must never come back as a file
  const dots = await get("/media/%2e%2e");
  assert.doesNotMatch(dots.headers.get("content-type") || "", /image|octet/);
});

/* ---------- Admin address and two-step sign-in ---------- */

test("the old /admin address is gone and robots.txt doesn't reveal the new one", async () => {
  assert.equal((await get("/admin")).status, 404);
  assert.equal((await get("/admin/login")).status, 404);
  const robots = await (await get("/robots.txt")).text();
  assert.doesNotMatch(robots, /adminportal/);
});

test("the sign-in page is only at /adminportal (never /adminportal/login)", async () => {
  for (const path of ["/adminportal/login", "/adminportal/login/verify", "/adminportal/login?next=/adminportal/blog"]) {
    const res = await get(path);
    assert.ok([302, 303, 307, 308].includes(res.status), `${path} → ${res.status}`);
    assert.equal(new URL(res.headers.get("location"), BASE).pathname, "/adminportal", path);
  }
});

test("the admin sign-in page asks search engines not to index it", async () => {
  const res = await get("/adminportal");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("x-robots-tag") || "", /noindex/);
});

test("the code step can't be reached without the right password first", async () => {
  // A made-up "password was right" cookie is ignored: back to the password form
  const forged = await get("/adminportal", { headers: { cookie: `sathya_2fa=2.${Date.now() + 600000}.0123456789abcdef.${"x".repeat(32)}` } });
  assert.ok([302, 303, 307, 308].includes(forged.status), `forged → ${forged.status}`);
  const to = new URL(forged.headers.get("location"), BASE);
  assert.equal(to.pathname, "/adminportal");
  assert.ok(to.searchParams.has("expired2fa"));
  const after = await get(to.pathname + to.search, { headers: { cookie: `sathya_2fa=2.${Date.now() + 600000}.0123456789abcdef.${"x".repeat(32)}` } });
  assert.equal(after.status, 200, "no redirect loop");
  assert.match(await after.text(), /Sign in to the admin panel/);
});

test("an old, ended session cookie leads to the sign-in form without a redirect loop", async () => {
  const cookie = "sathya_admin=" + "b".repeat(43);
  const res = await get("/adminportal", { headers: { cookie } });
  assert.ok([302, 303, 307, 308].includes(res.status), `→ ${res.status}`);
  const to = new URL(res.headers.get("location"), BASE);
  assert.equal(to.pathname + to.search, "/adminportal?expired=1");
  const page = await get(to.pathname + to.search, { headers: { cookie } });
  assert.equal(page.status, 200);
  assert.match(await page.text(), /signed out because your session ended/);
});
