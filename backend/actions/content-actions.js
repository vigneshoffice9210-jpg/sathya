"use server";

import { revalidatePath } from "next/cache";
import { refreshSite } from "../lib/refresh";
import { redirect } from "next/navigation";
import { query, queryOne } from "../lib/db";
import { requireAdmin } from "../lib/auth";
import { can } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { checked, int, isImageUrl, istInputToDate, sortOrder, str } from "../lib/form";
import { slugify } from "../lib/validation";
import { DEFAULT_PAGES, DEFAULT_SETTINGS } from "../lib/defaults";
import { fmtDateTime, SETTING_KEYS } from "../lib/format";
import { hasFile, saveImageUpload } from "../lib/uploads";
import { editUrl, ensureBaseline, getRevision, recordRevision, REVISION_FIELDS } from "../lib/revisions";
import { applyMenuChoice, moveMenuLinks, removeMenuLinks } from "../lib/menus";

// Every exported function is a public endpoint and checks permissions itself.
// Each save stores a version (content_revisions) and an activity-log entry.

// refreshSite (lib/refresh.js): every page and the sitemap pick up the change
const IMAGE_HINT = "Image link must start with https:// (or / for images on this site).";

/** Uses an uploaded file if one was chosen, otherwise the typed link. */
async function imageFrom(fd, fileKey, urlKey) {
  const file = fd.get(fileKey);
  if (hasFile(file)) {
    const up = await saveImageUpload(file);
    return up.error ? { error: up.error } : { url: up.url };
  }
  const url = str(fd, urlKey, 500);
  return isImageUrl(url) ? { url: url || null } : { error: IMAGE_HINT };
}

/** Address of a service page, e.g. /services/web-development/static-websites */
async function serviceHref(categoryId, slug) {
  const cat = await queryOne("SELECT slug FROM service_categories WHERE id = ?", [categoryId]);
  return cat && slug ? `/services/${cat.slug}/${slug}` : null;
}

/** The "Show in the main menu" box: only for roles that manage menus. */
const menuChoice = (fd, admin, link) => (can(admin, "menus") ? applyMenuChoice(fd, admin, link) : "");

function seoFields(fd) {
  return { meta_title: str(fd, "meta_title", 160) || null, meta_description: str(fd, "meta_description", 300) || null };
}

/* ---------------- Services ---------------- */

export async function saveServiceAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "seo" });
  const id = int(fd, "id");
  const before = id ? await queryOne("SELECT * FROM services WHERE id = ?", [id]) : null;
  if (id && !before) return { ok: false, message: "That service no longer exists." };

  // SEO role: may change only the search-engine fields of an existing service
  if (!can(admin, "content")) {
    if (!before) return { ok: false, message: "Only Editors and Administrators can add services." };
    await ensureBaseline("service", id, before);
    await query("UPDATE services SET ? WHERE id = ?", [seoFields(fd), id]);
    const after = await queryOne("SELECT * FROM services WHERE id = ?", [id]);
    await recordRevision("service", id, after, admin, "SEO details updated");
    await logActivity(admin, "update", { type: "service", id, summary: `Updated SEO of “${before.title}”` });
    refreshSite();
    return { ok: true, message: "SEO details saved." };
  }

  const image = await imageFrom(fd, "image_file", "image_url");
  const data = {
    category_id: int(fd, "category_id"),
    title: str(fd, "title", 160),
    slug: slugify(str(fd, "slug", 120) || str(fd, "title", 160)),
    summary: str(fd, "summary", 500),
    content: str(fd, "content", 20000),
    features: str(fd, "features", 5000),
    image_url: image.url ?? null,
    sort_order: sortOrder(fd),
    is_published: checked(fd, "is_published") ? 1 : 0,
    ...seoFields(fd),
  };

  const errors = [];
  if (image.error) errors.push(image.error);
  if (!data.category_id || !(await queryOne("SELECT id FROM service_categories WHERE id = ?", [data.category_id]))) errors.push("Choose a category.");
  if (data.title.length < 2) errors.push("Title is required.");
  if (!data.slug) errors.push("URL slug is required.");
  if (data.summary.length < 10) errors.push("Summary should be at least 10 characters.");
  if (await queryOne("SELECT id FROM services WHERE category_id = ? AND slug = ? AND id <> ?", [data.category_id, data.slug, id || 0])) {
    errors.push("Another service in this category already uses that URL slug.");
  }
  if (errors.length) return { ok: false, message: errors.join(" ") };

  if (before) {
    await ensureBaseline("service", id, before);
    await query("UPDATE services SET ? WHERE id = ?", [data, id]);
    await recordRevision("service", id, data, admin, str(fd, "note", 200) || "Edited");
    await logActivity(admin, "update", { type: "service", id, summary: `Edited service “${data.title}”` });
    const href = await serviceHref(data.category_id, data.slug);
    await moveMenuLinks(await serviceHref(before.category_id, before.slug), href, admin);
    const menuNote = await menuChoice(fd, admin, { href, label: data.title });
    refreshSite();
    return { ok: true, message: `“${data.title}” saved${data.is_published ? " and live on the website" : " (hidden from the website)"}.${menuNote}` };
  }
  const res = await query("INSERT INTO services SET ?", [data]);
  await recordRevision("service", res.insertId, data, admin, "Created");
  await logActivity(admin, "create", { type: "service", id: res.insertId, summary: `Created service “${data.title}”` });
  await menuChoice(fd, admin, { href: await serviceHref(data.category_id, data.slug), label: data.title });
  refreshSite();
  redirect(`/adminportal/services/${res.insertId}?created=1`);
}

export async function toggleServiceAction(formData) {
  const admin = await requireAdmin({ perm: "content" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT * FROM services WHERE id = ?", [id]) : null;
  if (!row) return;
  await ensureBaseline("service", id, row);
  await query("UPDATE services SET is_published = 1 - is_published WHERE id = ?", [id]);
  const after = { ...row, is_published: row.is_published ? 0 : 1 };
  await recordRevision("service", id, after, admin, after.is_published ? "Published" : "Hidden");
  await logActivity(admin, after.is_published ? "publish" : "unpublish", { type: "service", id, summary: `${after.is_published ? "Published" : "Hid"} “${row.title}”` });
  refreshSite();
}

export async function deleteServiceAction(formData) {
  const admin = await requireAdmin({ perm: "content" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT title, slug, category_id FROM services WHERE id = ?", [id]) : null;
  if (row) {
    const href = await serviceHref(row.category_id, row.slug);
    await query("DELETE FROM services WHERE id = ?", [id]);
    await removeMenuLinks(href, admin);
    await logActivity(admin, "delete", { type: "service", id, summary: `Deleted service “${row.title}”` });
  }
  refreshSite();
  redirect("/adminportal/services?deleted=1");
}

/* ---------------- Categories ---------------- */

export async function saveCategoryAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "seo" });
  const id = int(fd, "id");
  const before = id ? await queryOne("SELECT * FROM service_categories WHERE id = ?", [id]) : null;
  if (id && !before) return { ok: false, message: "That category no longer exists." };

  if (!can(admin, "categories")) {
    if (!before) return { ok: false, message: "Only Administrators can add categories." };
    await ensureBaseline("category", id, before);
    await query("UPDATE service_categories SET ? WHERE id = ?", [seoFields(fd), id]);
    const after = await queryOne("SELECT * FROM service_categories WHERE id = ?", [id]);
    await recordRevision("category", id, after, admin, "SEO details updated");
    await logActivity(admin, "update", { type: "category", id, summary: `Updated SEO of category “${before.name}”` });
    refreshSite();
    return { ok: true, message: "SEO details saved." };
  }

  const image = await imageFrom(fd, "image_file", "image_url");
  const data = {
    name: str(fd, "name", 120),
    slug: slugify(str(fd, "slug", 120) || str(fd, "name", 120)),
    icon: ["code", "mobile", "chart"].includes(str(fd, "icon")) ? str(fd, "icon") : "code",
    description: str(fd, "description", 500),
    intro: str(fd, "intro", 5000) || null,
    image_url: image.url ?? null,
    sort_order: sortOrder(fd),
    ...seoFields(fd),
  };
  const errors = [];
  if (image.error) errors.push(image.error);
  if (data.name.length < 2) errors.push("Name is required.");
  if (!data.slug) errors.push("URL slug is required.");
  if (data.description.length < 10) errors.push("Description should be at least 10 characters.");
  if (await queryOne("SELECT id FROM service_categories WHERE slug = ? AND id <> ?", [data.slug, id || 0])) {
    errors.push("Another category already uses that URL slug.");
  }
  if (errors.length) return { ok: false, message: errors.join(" ") };

  if (before) {
    await ensureBaseline("category", id, before);
    await query("UPDATE service_categories SET ? WHERE id = ?", [data, id]);
    if (before.slug !== data.slug) {
      await moveMenuLinks(`/services/${before.slug}`, `/services/${data.slug}`, admin);
      for (const sv of await query("SELECT slug FROM services WHERE category_id = ?", [id])) {
        await moveMenuLinks(`/services/${before.slug}/${sv.slug}`, `/services/${data.slug}/${sv.slug}`, admin);
      }
    }
    await recordRevision("category", id, data, admin, "Edited");
    await logActivity(admin, "update", { type: "category", id, summary: `Edited category “${data.name}”` });
    refreshSite();
    return { ok: true, message: `Category “${data.name}” saved.` };
  }
  const res = await query("INSERT INTO service_categories SET ?", [data]);
  await recordRevision("category", res.insertId, data, admin, "Created");
  await logActivity(admin, "create", { type: "category", id: res.insertId, summary: `Created category “${data.name}”` });
  refreshSite();
  redirect(`/adminportal/services?saved=${encodeURIComponent(data.name)}`);
}

export async function deleteCategoryAction(formData) {
  const admin = await requireAdmin({ perm: "categories" });
  const id = int(formData, "id");
  const used = await queryOne("SELECT COUNT(*) AS n FROM services WHERE category_id = ?", [id]);
  if (Number(used?.n) > 0) redirect("/adminportal/services?error=category-not-empty");
  const row = id ? await queryOne("SELECT name FROM service_categories WHERE id = ?", [id]) : null;
  if (row) {
    await query("DELETE FROM service_categories WHERE id = ?", [id]);
    await logActivity(admin, "delete", { type: "category", id, summary: `Deleted category “${row.name}”` });
  }
  refreshSite();
  redirect("/adminportal/services?deleted=1");
}

/* ---------------- Pages (hero text + SEO of the fixed pages) ---------------- */

export async function savePageAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "seo" });
  const key = str(fd, "page_key", 40);
  const def = DEFAULT_PAGES[key];
  if (!def) return { ok: false, message: "Unknown page." };

  const before = (await queryOne("SELECT * FROM pages WHERE page_key = ?", [key])) || { ...def };
  const full = can(admin, "content");
  const data = {
    eyebrow: full ? str(fd, "eyebrow", 80) : before.eyebrow,
    title: full ? str(fd, "title", 200) : before.title,
    lead: full ? str(fd, "lead", 600) : before.lead,
    ...seoFields(fd),
  };
  const fields = def.fields || ["eyebrow", "title", "lead"];
  // Empty fields are allowed: the website then shows the original default text.
  if (full && fields.includes("title") && data.title && data.title.length < 3) return { ok: false, message: "The page heading is too short." };
  if (data.meta_title && data.meta_title.length < 10) return { ok: false, message: "The meta title is too short to be useful in search results." };

  await ensureBaseline("page", key, before);
  await query(
    `INSERT INTO pages (page_key, eyebrow, title, lead, meta_title, meta_description) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), title = VALUES(title), lead = VALUES(lead),
       meta_title = VALUES(meta_title), meta_description = VALUES(meta_description)`,
    [key, data.eyebrow, data.title, data.lead, data.meta_title, data.meta_description]
  );
  await recordRevision("page", key, data, admin, full ? "Edited" : "SEO details updated");
  await logActivity(admin, "update", { type: "page", id: key, summary: `Edited the ${def.label} page` });
  const menuNote = await menuChoice(fd, admin, { href: def.path, label: def.label });
  refreshSite();
  return { ok: true, message: `${def.label} page saved and live.${menuNote}` };
}

/* ---------------- Your own pages (served at /<slug>) ---------------- */

// Addresses already used by the website itself
const RESERVED_SLUGS = new Set([
  "about", "services", "process", "why-us", "blog", "contact", "forms", "admin", "adminportal", "api", "media", "sitemap", "robots",
  "home", "index", "new", "login", "logout", "search", "favicon", "static", "public", "next", "_next", "manifest",
]);

export async function saveCustomPageAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "seo" });
  const id = int(fd, "id");
  const before = id ? await queryOne("SELECT * FROM custom_pages WHERE id = ?", [id]) : null;
  if (id && !before) return { ok: false, message: "That page no longer exists." };

  // SEO role: only the search-engine fields of an existing page
  if (!can(admin, "content")) {
    if (!before) return { ok: false, message: "Only Editors and Administrators can create pages." };
    await ensureBaseline("custom_page", id, before);
    await query("UPDATE custom_pages SET ? WHERE id = ?", [seoFields(fd), id]);
    const after = await queryOne("SELECT * FROM custom_pages WHERE id = ?", [id]);
    await recordRevision("custom_page", id, after, admin, "SEO details updated");
    await logActivity(admin, "update", { type: "custom_page", id, summary: `Updated SEO of page “${before.title}”` });
    refreshSite();
    return { ok: true, message: "SEO details saved." };
  }

  const status = str(fd, "status");
  const data = {
    title: str(fd, "title", 200),
    slug: slugify(str(fd, "slug", 120) || str(fd, "title", 200)),
    eyebrow: str(fd, "eyebrow", 80),
    lead: str(fd, "lead", 600),
    content: str(fd, "content", 100000),
    is_published: status ? (status === "published" ? 1 : 0) : before?.is_published ?? 0,
    ...seoFields(fd),
  };
  const errors = [];
  if (data.title.length < 3) errors.push("Give the page a heading (at least 3 characters).");
  if (!data.slug) errors.push("Web address is required.");
  else if (RESERVED_SLUGS.has(data.slug)) errors.push(`The address /${data.slug} is already used by the website. Choose another one.`);
  else if (await queryOne("SELECT id FROM custom_pages WHERE slug = ? AND id <> ?", [data.slug, id || 0])) errors.push(`Another page already uses /${data.slug}.`);
  if (data.is_published && data.content.replace(/\s+/g, " ").trim().length < 20) errors.push("Add some content (20+ characters) before publishing.");
  if (data.meta_title && data.meta_title.length < 10) errors.push("The meta title is too short to be useful in search results.");
  if (errors.length) return { ok: false, message: errors.join(" ") };

  const href = `/${data.slug}`;
  const note = data.is_published && !before?.is_published ? "Published" : !data.is_published && before?.is_published ? "Moved to drafts" : before ? "Edited" : "Created";
  if (before) {
    await ensureBaseline("custom_page", id, before);
    await query("UPDATE custom_pages SET ? WHERE id = ?", [data, id]);
    await recordRevision("custom_page", id, data, admin, note);
    await logActivity(admin, note === "Published" ? "publish" : note === "Moved to drafts" ? "unpublish" : "update", { type: "custom_page", id, summary: `${note} page “${data.title}”` });
    await moveMenuLinks(`/${before.slug}`, href, admin);
    const menuNote = await menuChoice(fd, admin, { href, label: data.title });
    refreshSite();
    return {
      ok: true,
      message: (data.is_published ? `Saved. The page is live at ${href}.` : "Draft saved. It isn't visible on the website yet.") + menuNote +
        (!data.is_published && menuNote.includes("main menu") && !menuNote.includes("Hidden") ? " (The menu link works once the page is published.)" : ""),
    };
  }
  const res = await query("INSERT INTO custom_pages SET ?", [data]);
  await recordRevision("custom_page", res.insertId, data, admin, note);
  await logActivity(admin, data.is_published ? "publish" : "create", { type: "custom_page", id: res.insertId, summary: `${note} page “${data.title}”` });
  await menuChoice(fd, admin, { href, label: data.title });
  refreshSite();
  redirect(`/adminportal/pages/custom/${res.insertId}?created=1`);
}

export async function deleteCustomPageAction(formData) {
  const admin = await requireAdmin({ perm: "content" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT title, slug FROM custom_pages WHERE id = ?", [id]) : null;
  if (row) {
    await query("DELETE FROM custom_pages WHERE id = ?", [id]);
    await removeMenuLinks(`/${row.slug}`, admin);
    await logActivity(admin, "delete", { type: "custom_page", id, summary: `Deleted page “${row.title}”` });
  }
  refreshSite();
  redirect("/adminportal/pages?deleted=1");
}

/* ---------------- Blog ---------------- */

export async function savePostAction(_prev, fd) {
  const admin = await requireAdmin({ perm: "blog" });
  const id = int(fd, "id");
  const before = id ? await queryOne("SELECT * FROM blog_posts WHERE id = ?", [id]) : null;
  if (id && !before) return { ok: false, message: "That post no longer exists." };

  const image = await imageFrom(fd, "cover_file", "cover_image");
  const status = str(fd, "status") === "published" ? "published" : "draft";
  let publishedAt = istInputToDate(str(fd, "published_at", 20));
  if (status === "published" && !publishedAt) publishedAt = before?.published_at || new Date();

  const data = {
    title: str(fd, "title", 200),
    slug: slugify(str(fd, "slug", 160) || str(fd, "title", 200)),
    excerpt: str(fd, "excerpt", 500),
    content: str(fd, "content", 100000),
    cover_image: image.url ?? null,
    category: str(fd, "category", 80) || "General",
    tags: str(fd, "tags", 300).split(",").map((t) => t.trim()).filter(Boolean).join(", "),
    status,
    published_at: publishedAt,
    ...seoFields(fd),
  };

  const errors = [];
  if (image.error) errors.push(image.error);
  if (data.title.length < 5) errors.push("Give the post a title (at least 5 characters).");
  if (!data.slug) errors.push("URL slug is required.");
  if (status === "published" && data.excerpt.length < 20) errors.push("Add a short excerpt (20+ characters) before publishing – it's shown on the blog page and in Google.");
  if (status === "published" && data.content.length < 100) errors.push("The post needs some content (100+ characters) before publishing.");
  if (await queryOne("SELECT id FROM blog_posts WHERE slug = ? AND id <> ?", [data.slug, id || 0])) {
    errors.push("Another post already uses that URL slug.");
  }
  if (errors.length) return { ok: false, message: errors.join(" ") };

  const wasPublished = before?.status === "published";
  const action = status === "published" && !wasPublished ? "publish" : status === "draft" && wasPublished ? "unpublish" : before ? "update" : "create";
  const note = { publish: "Published", unpublish: "Moved to drafts", update: "Edited", create: "Created" }[action];

  if (before) {
    await ensureBaseline("post", id, before);
    await query("UPDATE blog_posts SET ? WHERE id = ?", [data, id]);
    await recordRevision("post", id, data, admin, note);
    await logActivity(admin, action, { type: "post", id, summary: `${note} post “${data.title}”` });
    refreshSite();
    const scheduled = status === "published" && publishedAt > new Date();
    return {
      ok: true,
      message: status === "draft" ? "Draft saved. It isn't visible on the website." : scheduled ? `Scheduled – it goes live on ${fmtDateTime(publishedAt)}.` : "Saved and live on the blog.",
    };
  }
  const res = await query("INSERT INTO blog_posts SET ?", [{ ...data, author_id: admin.id }]);
  await recordRevision("post", res.insertId, data, admin, note);
  await logActivity(admin, action, { type: "post", id: res.insertId, summary: `${note} post “${data.title}”` });
  refreshSite();
  redirect(`/adminportal/blog/${res.insertId}?created=1`);
}

export async function deletePostAction(formData) {
  const admin = await requireAdmin({ perm: "blog" });
  const id = int(formData, "id");
  const row = id ? await queryOne("SELECT title, author_id FROM blog_posts WHERE id = ?", [id]) : null;
  // SEO writers may edit any post, but delete only their own; editors and administrators may delete any
  if (row && !can(admin, "content") && row.author_id !== admin.id) redirect(`/adminportal/blog/${id}?error=delete`);
  if (row) {
    await query("DELETE FROM blog_posts WHERE id = ?", [id]);
    await logActivity(admin, "delete", { type: "post", id, summary: `Deleted post “${row.title}”` });
  }
  refreshSite();
  redirect("/adminportal/blog?deleted=1");
}

/* ---------------- Restore an earlier version ---------------- */

const RESTORE_PERMISSION = { service: "content", page: "content", custom_page: "content", category: "categories", post: "blog", settings: "settings" };

async function currentRow(type, id) {
  if (type === "service") return queryOne("SELECT * FROM services WHERE id = ?", [id]);
  if (type === "category") return queryOne("SELECT * FROM service_categories WHERE id = ?", [id]);
  if (type === "post") return queryOne("SELECT * FROM blog_posts WHERE id = ?", [id]);
  if (type === "custom_page") return queryOne("SELECT * FROM custom_pages WHERE id = ?", [id]);
  if (type === "page") return DEFAULT_PAGES[id] ? (await queryOne("SELECT * FROM pages WHERE page_key = ?", [id])) || { ...DEFAULT_PAGES[id] } : null;
  if (type === "settings") {
    const rows = await query("SELECT setting_key, setting_value FROM settings");
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
  }
  return null;
}

export async function restoreRevisionAction(formData) {
  const admin = await requireAdmin();
  const rev = await getRevision(int(formData, "revision_id") || 0);
  if (!rev) redirect("/adminportal?denied=1");
  const type = rev.entity_type;
  const entityId = rev.entity_id;
  await requireAdmin({ perm: RESTORE_PERMISSION[type] });
  const back = editUrl(type, entityId);

  const current = await currentRow(type, entityId);
  if (!current) redirect(`${back}?restore_error=gone`);

  const data = Object.fromEntries(REVISION_FIELDS[type].map((f) => [f, rev.data[f] ?? null]));

  // Guard against conflicts created since that version was saved
  if (type === "service") {
    if (!(await queryOne("SELECT id FROM service_categories WHERE id = ?", [data.category_id]))) data.category_id = current.category_id;
    if (await queryOne("SELECT id FROM services WHERE category_id = ? AND slug = ? AND id <> ?", [data.category_id, data.slug, entityId])) redirect(`${back}?restore_error=slug`);
  }
  if (type === "custom_page" && (await queryOne("SELECT id FROM custom_pages WHERE slug = ? AND id <> ?", [data.slug, entityId]))) redirect(`${back}?restore_error=slug`);
  if (type === "category" && (await queryOne("SELECT id FROM service_categories WHERE slug = ? AND id <> ?", [data.slug, entityId]))) redirect(`${back}?restore_error=slug`);
  if (type === "post") {
    if (await queryOne("SELECT id FROM blog_posts WHERE slug = ? AND id <> ?", [data.slug, entityId])) redirect(`${back}?restore_error=slug`);
    data.published_at = data.published_at ? new Date(data.published_at) : null;
  }

  await ensureBaseline(type, entityId, current);
  if (type === "service") await query("UPDATE services SET ? WHERE id = ?", [data, entityId]);
  if (type === "category") await query("UPDATE service_categories SET ? WHERE id = ?", [data, entityId]);
  if (type === "post") await query("UPDATE blog_posts SET ? WHERE id = ?", [data, entityId]);
  if (type === "custom_page") {
    await query("UPDATE custom_pages SET ? WHERE id = ?", [{ ...data, content: data.content || "" }, entityId]);
    await moveMenuLinks(`/${current.slug}`, `/${data.slug}`, admin);
  }
  if (type === "page") {
    await query(
      `INSERT INTO pages (page_key, eyebrow, title, lead, meta_title, meta_description) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE eyebrow = VALUES(eyebrow), title = VALUES(title), lead = VALUES(lead),
         meta_title = VALUES(meta_title), meta_description = VALUES(meta_description)`,
      [entityId, data.eyebrow || "", data.title || "", data.lead || "", data.meta_title, data.meta_description]
    );
  }
  if (type === "settings") {
    for (const k of SETTING_KEYS) {
      if (data[k] == null) continue;
      await query(
        "INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
        [k, String(data[k])]
      );
    }
  }

  const label = `Restored the version from ${fmtDateTime(rev.created_at)}${rev.admin_name ? ` by ${rev.admin_name}` : ""}`;
  await recordRevision(type, entityId, data, admin, label);
  await logActivity(admin, "restore", { type, id: entityId, summary: label });
  refreshSite();
  redirect(`${back}?restored=1`);
}
