import { query } from "./db";
import { DEFAULT_PAGES, DEFAULT_SETTINGS } from "./defaults";
import { isSafeHref, parseMenu } from "./format";
import { ensureBaseline, recordRevision } from "./revisions";

// Header and footer menus (Admin → Menus). Each menu is a JSON list in the settings table:
// [{ label, href, show }] – show: false keeps a link in the editor without showing it on the website.
// Nothing is added to a menu automatically: links are picked in Admin → Menus, or with the
// "Show in the main menu" box on a page or service.

export const MENUS = {
  header_menu: { label: "Main menu", short: "main menu", maxShown: 9, hint: "The links across the top of every page. 5–7 shown links fit best on laptops." },
  footer_menu: { label: "Footer “Company” links", short: "footer links", maxShown: 12, hint: "The link list in the footer." },
  footer_bottom_menu: { label: "Bottom bar links", short: "bottom bar", maxShown: 8, hint: "Small links on the very last line, e.g. Sitemap or Privacy Policy." },
};
export const MENU_MAX_ITEMS = 25; // shown + hidden, per menu

/** Every menu with hidden links included, as saved (or the defaults). */
export async function readMenus() {
  const rows = await query("SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?)", [Object.keys(MENUS)]);
  const saved = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  return Object.fromEntries(Object.keys(MENUS).map((k) => [k, parseMenu(saved[k] ?? DEFAULT_SETTINGS[k], DEFAULT_SETTINGS[k])]));
}

/** Checks a menu sent from the editor. Returns the clean list; problems are added to `errors`. */
export function cleanMenu(key, list, errors) {
  const menu = MENUS[key];
  if (!Array.isArray(list)) list = [];
  const clean = [];
  for (const item of list) {
    const label = String(item?.label || "").trim().slice(0, 40);
    const href = String(item?.href || "").trim().slice(0, 300);
    if (!label && !href) continue;
    if (!label) { errors.push(`${menu.label}: every link needs a label.`); continue; }
    if (!isSafeHref(href)) { errors.push(`${menu.label}: “${label}” needs a link starting with / (a page on this site) or https://`); continue; }
    clean.push({ label, href, show: item?.show !== false });
  }
  if (clean.length > MENU_MAX_ITEMS) errors.push(`${menu.label}: keep it to ${MENU_MAX_ITEMS} links or fewer (remove links you no longer need).`);
  const shown = clean.filter((i) => i.show).length;
  if (shown > menu.maxShown) errors.push(`${menu.label}: ${shown} links are switched on – show at most ${menu.maxShown} so it fits. Hide or remove some.`);
  if (key === "header_menu" && shown === 0) errors.push("Main menu: switch on at least one link.");
  return clean;
}

/** Saves menus and keeps a version of the site settings (so a change can be undone from the history). */
export async function saveMenus(values, admin, note) {
  const before = Object.fromEntries((await query("SELECT setting_key, setting_value FROM settings")).map((r) => [r.setting_key, r.setting_value]));
  const full = { ...DEFAULT_SETTINGS, ...before };
  await ensureBaseline("settings", 0, full);
  for (const [k, list] of Object.entries(values)) {
    await query(
      "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
      [k, JSON.stringify(list)]
    );
  }
  const after = { ...full, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, JSON.stringify(v)])) };
  await recordRevision("settings", 0, after, admin, note);
}

/** Where a link stands in the main menu: null (not in it) or { show, label }. */
export async function mainMenuState(href) {
  if (!href) return null;
  const { header_menu } = await readMenus();
  const item = header_menu.find((i) => i.href === href);
  return item ? { show: item.show, label: item.label } : null;
}

/**
 * The "Show in the main menu" box on page and service screens.
 * Ticked: adds the link (or switches it back on). Unticked: hides it, keeping its place and label.
 * Returns a short sentence for the save message, or "".
 */
export async function applyMenuChoice(fd, admin, { href, label }) {
  if (fd.get("menu_box") !== "1" || !href) return "";
  const want = fd.get("in_menu") === "on" || fd.get("in_menu") === "1";
  const typed = String(fd.get("menu_label") || "").trim().slice(0, 40);
  const menus = await readMenus();
  const list = menus.header_menu;
  const i = list.findIndex((x) => x.href === href);
  const shown = list.filter((x) => x.show).length;
  if (want) {
    if (i >= 0 && list[i].show && (!typed || typed === list[i].label)) return "";
    if ((i < 0 || !list[i].show) && shown >= MENUS.header_menu.maxShown) {
      return ` Not added to the main menu: it already shows ${shown} links. Hide one in Menus first.`;
    }
    if (i < 0 && list.length >= MENU_MAX_ITEMS) return " Not added to the main menu: it's full. Remove a link in Menus first.";
    const wasShown = i >= 0 && list[i].show;
    const item = { label: typed || (i >= 0 ? list[i].label : String(label || "").slice(0, 40)), href, show: true };
    if (i >= 0) list[i] = item;
    else list.push(item);
    await saveMenus({ header_menu: list }, admin, `Main menu: showed “${item.label}”`);
    return wasShown ? " Menu label updated." : i >= 0 ? " Shown in the main menu again." : " Added to the main menu.";
  }
  if (i >= 0 && list[i].show) {
    list[i] = { ...list[i], show: false };
    await saveMenus({ header_menu: list }, admin, `Main menu: hid “${list[i].label}”`);
    return " Hidden from the main menu.";
  }
  return "";
}

/** A page moved (new address): menu links pointing at the old address follow it. */
export async function moveMenuLinks(oldHref, newHref, admin) {
  if (!oldHref || !newHref || oldHref === newHref) return;
  const menus = await readMenus();
  const changed = {};
  for (const [k, list] of Object.entries(menus)) {
    if (list.some((i) => i.href === oldHref)) changed[k] = list.map((i) => (i.href === oldHref ? { ...i, href: newHref } : i));
  }
  if (Object.keys(changed).length) await saveMenus(changed, admin, `Menus: link moved from ${oldHref} to ${newHref}`);
}

/** A page was deleted: remove its links so menus never point at a missing page. */
export async function removeMenuLinks(href, admin) {
  if (!href) return;
  const menus = await readMenus();
  const changed = {};
  for (const [k, list] of Object.entries(menus)) {
    if (list.some((i) => i.href === href)) changed[k] = list.filter((i) => i.href !== href);
  }
  // Never leave the main menu empty
  if (changed.header_menu && !changed.header_menu.some((i) => i.show)) changed.header_menu = menus.header_menu.map((i) => (i.href === href ? { ...i, show: false } : i));
  if (Object.keys(changed).length) await saveMenus(changed, admin, `Menus: removed links to ${href}`);
}

/** Everything that can be picked in the menu editor, grouped. */
export async function menuLinkOptions() {
  const [custom, cats, services, posts, forms] = await Promise.all([
    query("SELECT slug, title, is_published FROM custom_pages ORDER BY title").catch(() => []),
    query("SELECT id, name, slug FROM service_categories ORDER BY sort_order, name"),
    query("SELECT title, slug, category_id, is_published FROM services ORDER BY sort_order, title"),
    query("SELECT title, slug, status FROM blog_posts ORDER BY published_at DESC, id DESC LIMIT 100"),
    query("SELECT name, title, slug, is_active FROM forms ORDER BY name").catch(() => []),
  ]);
  const catSlug = new Map(cats.map((c) => [c.id, c.slug]));
  const off = (on, word = "hidden") => (on ? "" : ` (${word})`);
  return [
    { group: "Main pages", items: Object.values(DEFAULT_PAGES).map((p) => ({ label: p.label, href: p.path })) },
    { group: "Your pages", items: custom.map((p) => ({ label: p.title, href: `/${p.slug}`, note: off(p.is_published, "draft") })) },
    { group: "Service categories", items: cats.map((c) => ({ label: c.name, href: `/services/${c.slug}` })) },
    {
      group: "Services",
      items: services.filter((s) => catSlug.has(s.category_id)).map((s) => ({ label: s.title, href: `/services/${catSlug.get(s.category_id)}/${s.slug}`, note: off(s.is_published) })),
    },
    { group: "Blog posts", items: posts.map((p) => ({ label: p.title.slice(0, 40), href: `/blog/${p.slug}`, note: off(p.status === "published", "draft") })) },
    { group: "Forms", items: forms.map((f) => ({ label: (f.title || f.name).slice(0, 40), href: `/forms/${f.slug}`, note: off(f.is_active, "off") })) },
    { group: "Other", items: [{ label: "Sitemap", href: "/sitemap.xml" }] },
  ].filter((g) => g.items.length);
}
