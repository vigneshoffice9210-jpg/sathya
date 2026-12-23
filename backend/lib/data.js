import { cache } from "react";
import { logEvent } from "./logs";
import { query } from "./db";
import { DEFAULT_CATEGORIES, DEFAULT_PAGES, DEFAULT_POSTS, DEFAULT_SETTINGS } from "./defaults";
import { parseMenu } from "./format";
import { readingMinutes } from "./richtext";

// Public read helpers. If the database is unreachable, pages fall back to the
// built-in default content (and the error is logged) instead of crashing.

function logDbError(where, err) {
  console.error(`[db] ${where} failed – using default content:`, err.code || err.message);
  logEvent("error", "database", `Couldn't load ${where.replace(/^get/, "").toLowerCase()} – the website showed default content`, { details: err });
}

const toLines = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

const toParagraphs = (text) =>
  String(text || "")
    .split(/\r?\n\s*\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

function shapeService(s, category) {
  return {
    ...s,
    categorySlug: category.slug,
    categoryName: category.name,
    paragraphs: toParagraphs(s.content),
    featureList: toLines(s.features),
    href: `/services/${category.slug}/${s.slug}`,
  };
}

function shapeCategory(c, services) {
  const shaped = { ...c, href: `/services/${c.slug}` };
  shaped.services = services.map((s) => shapeService(s, shaped));
  return shaped;
}

const fallbackCategories = () =>
  DEFAULT_CATEGORIES.map((c, i) =>
    shapeCategory({ id: i + 1, sort_order: i, ...c }, c.services.map((s, j) => ({ id: j + 1, image_url: null, ...s })))
  );

// The website shows only the links switched on in Admin → Menus
const shown = (json, fallback) => parseMenu(json, fallback).filter((i) => i.show).map(({ label, href }) => ({ label, href }));

function withMenus(s) {
  return {
    ...s,
    menus: {
      header: shown(s.header_menu, DEFAULT_SETTINGS.header_menu),
      footer: shown(s.footer_menu, DEFAULT_SETTINGS.footer_menu),
      bottom: shown(s.footer_bottom_menu, DEFAULT_SETTINGS.footer_bottom_menu),
    },
    copyright: String(s.footer_copyright || "").replaceAll("{year}", String(new Date().getFullYear())),
  };
}

/** Email (SMTP) settings: read only by lib/mail.js and the admin settings page. */
export const PRIVATE_SETTING_KEYS = [
  "smtp_host", "smtp_port", "smtp_secure", "smtp_user", "smtp_pass", "mail_from", "mail_from_name", "notify_to",
  "form_notify_to", "form_autoreply_subject", "form_autoreply_message",
];
const publicDefaults = (s) => { for (const k of PRIVATE_SETTING_KEYS) delete s[k]; return s; };
// Only the known site settings are passed to pages; Google / tracking keys live in lib/integrations.js
const known = (row) => Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, row.setting_key);

/** Site settings with defaults filled in, plus parsed menus (settings.menus.header / footer / bottom). */
export const getSettings = cache(async () => {
  try {
    const rows = await query("SELECT setting_key, setting_value FROM settings");
    const fromDb = Object.fromEntries(rows.filter(known).map((r) => [r.setting_key, r.setting_value]));
    for (const k of PRIVATE_SETTING_KEYS) delete fromDb[k]; // mail server details never reach page code
    return withMenus(publicDefaults({ ...DEFAULT_SETTINGS, ...fromDb }));
  } catch (err) {
    logDbError("getSettings", err);
    return withMenus(publicDefaults({ ...DEFAULT_SETTINGS }));
  }
});

/** All categories, each with its published services, in display order. */
export const getCategories = cache(async () => {
  try {
    const cats = await query("SELECT * FROM service_categories ORDER BY sort_order, name");
    const services = await query(
      "SELECT * FROM services WHERE is_published = 1 ORDER BY sort_order, title"
    );
    return cats.map((c) => shapeCategory(c, services.filter((s) => s.category_id === c.id)));
  } catch (err) {
    logDbError("getCategories", err);
    return fallbackCategories();
  }
});

export const getCategory = cache(async (slug) => {
  const cats = await getCategories();
  return cats.find((c) => c.slug === slug) ?? null;
});

export const getService = cache(async (categorySlug, slug) => {
  const cat = await getCategory(categorySlug);
  if (!cat) return null;
  const service = cat.services.find((s) => s.slug === slug);
  return service ? { service, category: cat } : null;
});

/* ---------------- Pages (hero text + SEO of the fixed pages) ---------------- */

export const getPage = cache(async (key) => {
  const base = DEFAULT_PAGES[key];
  try {
    const row = await query("SELECT * FROM pages WHERE page_key = ? LIMIT 1", [key]);
    if (!row[0]) return { key, ...base };
    const r = row[0];
    // Empty fields fall back to the default text, so a page never shows a blank heading.
    return {
      key, ...base,
      eyebrow: r.eyebrow || base.eyebrow,
      title: r.title || base.title,
      lead: r.lead || base.lead,
      meta_title: r.meta_title || base.meta_title,
      meta_description: r.meta_description || base.meta_description,
    };
  } catch (err) {
    logDbError("getPage", err);
    return { key, ...base };
  }
});

/** Next.js metadata object for a fixed page. */
export async function pageMetadata(key, extra = {}) {
  const p = await getPage(key);
  return {
    title: key === "home" ? { absolute: p.meta_title } : p.meta_title,
    description: p.meta_description,
    alternates: { canonical: p.path },
    openGraph: { title: p.meta_title, description: p.meta_description, url: p.path },
    ...extra,
  };
}

/* ---------------- Blog ---------------- */

const toTags = (t) => String(t || "").split(",").map((s) => s.trim()).filter(Boolean);

function shapePost(p) {
  return { ...p, href: `/blog/${p.slug}`, tagList: toTags(p.tags), author: p.author_name || "" /* pages show "<site name> team" */ };
}

const fallbackPosts = () =>
  DEFAULT_POSTS.map((p, i) => shapePost({ id: i + 1, status: "published", ...p, published_at: new Date(p.published_at) }));

const fallbackSummaries = () => fallbackPosts().map(({ content, ...p }) => ({ ...p, minutes: readingMinutes(content) }));

/**
 * Published posts, newest first (posts scheduled for a future date stay hidden until then).
 * Lists, cards, the footer and the sitemap don't need the article text, so it isn't loaded here:
 * each post has `minutes` (reading time, counted by the database) instead. Use getPost(slug) for the full post.
 */
export const getPublishedPosts = cache(async () => {
  try {
    const rows = await query(
      `SELECT p.id, p.slug, p.title, p.excerpt, p.cover_image, p.category, p.tags, p.author_id, p.status, p.published_at,
              p.meta_title, p.meta_description, p.created_at, p.updated_at, a.name AS author_name,
              GREATEST(1, ROUND((CHAR_LENGTH(TRIM(COALESCE(p.content, ''))) - CHAR_LENGTH(REPLACE(TRIM(COALESCE(p.content, '')), ' ', '')) + 1) / 200)) AS minutes
       FROM blog_posts p LEFT JOIN admins a ON a.id = p.author_id
       WHERE p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()
       ORDER BY p.published_at DESC, p.id DESC`
    );
    return rows.map((r) => shapePost({ ...r, minutes: Number(r.minutes) || 1 }));
  } catch (err) {
    logDbError("getPublishedPosts", err);
    return fallbackSummaries();
  }
});

/** One published post with its full text, or null. */
export const getPost = cache(async (slug) => {
  if (!/^[a-z0-9-]{1,160}$/.test(String(slug))) return null;
  try {
    const rows = await query(
      `SELECT p.*, a.name AS author_name FROM blog_posts p LEFT JOIN admins a ON a.id = p.author_id
       WHERE p.slug = ? AND p.status = 'published' AND p.published_at <= UTC_TIMESTAMP() LIMIT 1`,
      [slug]
    );
    return rows[0] ? shapePost(rows[0]) : null;
  } catch (err) {
    logDbError("getPost", err);
    return fallbackPosts().find((p) => p.slug === slug) ?? null;
  }
});

/** For /sitemap.xml: when each main page (home, about…) was last edited in Admin → Pages. */
export async function getSitemapExtras() {
  try {
    const pages = await query("SELECT page_key, updated_at FROM pages");
    return { pageUpdated: Object.fromEntries(pages.map((p) => [p.page_key, p.updated_at])) };
  } catch (err) {
    logDbError("getSitemapExtras", err);
    return { pageUpdated: {} };
  }
}

/* ---------------- Your own pages (Admin → Pages → New page) ---------------- */

const shapeCustomPage = (p) => ({ ...p, href: `/${p.slug}` });

/** Published pages created in the admin (for the sitemap). */
export const getPublishedCustomPages = cache(async () => {
  try {
    const rows = await query("SELECT id, slug, title, updated_at FROM custom_pages WHERE is_published = 1 ORDER BY title");
    return rows.map(shapeCustomPage);
  } catch (err) {
    logDbError("getCustomPages", err);
    return [];
  }
});

/** One published page by its address, or null. */
export const getCustomPage = cache(async (slug) => {
  if (!/^[a-z0-9-]{1,120}$/.test(String(slug))) return null;
  try {
    const rows = await query("SELECT * FROM custom_pages WHERE slug = ? AND is_published = 1 LIMIT 1", [slug]);
    return rows[0] ? shapeCustomPage(rows[0]) : null;
  } catch (err) {
    logDbError("getCustomPage", err);
    return null;
  }
});
