import { query, queryOne } from "./db";
import { SETTING_KEYS } from "./format";

// Every save stores a snapshot of the editable fields, so any earlier version can be compared and restored.

export const REVISION_FIELDS = {
  service: ["title", "category_id", "slug", "summary", "content", "features", "image_url", "sort_order", "is_published", "meta_title", "meta_description"],
  category: ["name", "slug", "icon", "description", "intro", "image_url", "sort_order", "meta_title", "meta_description"],
  post: ["title", "slug", "excerpt", "content", "cover_image", "category", "tags", "status", "published_at", "meta_title", "meta_description"],
  page: ["eyebrow", "title", "lead", "meta_title", "meta_description"],
  custom_page: ["title", "slug", "eyebrow", "lead", "content", "is_published", "meta_title", "meta_description"],
  settings: SETTING_KEYS,
};

export const FIELD_LABELS = {
  title: "Title", name: "Name", category_id: "Category", slug: "URL slug", summary: "Summary", content: "Content",
  features: "What's included", image_url: "Image", sort_order: "Display order", is_published: "Published",
  meta_title: "Meta title", meta_description: "Meta description", icon: "Icon", description: "Description",
  intro: "Overview", excerpt: "Excerpt", cover_image: "Cover image", category: "Category", tags: "Tags",
  status: "Status", published_at: "Publish date", eyebrow: "Small heading", lead: "Intro text",
};

const KEEP_PER_ITEM = 50;

export const snapshot = (type, row) =>
  Object.fromEntries(REVISION_FIELDS[type].map((f) => [f, row?.[f] instanceof Date ? row[f].toISOString() : row?.[f] ?? null]));

export async function recordRevision(type, entityId, row, admin, note = "") {
  const id = String(entityId);
  await query(
    `INSERT INTO content_revisions (entity_type, entity_id, data, note, admin_id, admin_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [type, id, JSON.stringify(snapshot(type, row)), note.slice(0, 200), admin?.id ?? null, (admin?.name || "").slice(0, 100)]
  );
  // Keep the newest versions only
  const cutoff = await queryOne(
    "SELECT id FROM content_revisions WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC LIMIT 1 OFFSET ?",
    [type, id, KEEP_PER_ITEM]
  );
  if (cutoff) await query("DELETE FROM content_revisions WHERE entity_type = ? AND entity_id = ? AND id <= ?", [type, id, cutoff.id]);
}

/** Before the first edit of existing content (e.g. the seeded defaults), keep the original as version 1. */
export async function ensureBaseline(type, entityId, row) {
  if (!row) return;
  const has = await queryOne("SELECT id FROM content_revisions WHERE entity_type = ? AND entity_id = ? LIMIT 1", [type, String(entityId)]);
  if (!has) await recordRevision(type, entityId, row, null, "Original version");
}

export async function listRevisions(type, entityId, limit = 20) {
  return query(
    `SELECT id, note, admin_name, created_at FROM content_revisions
     WHERE entity_type = ? AND entity_id = ? ORDER BY id DESC LIMIT ?`,
    [type, String(entityId), limit]
  );
}

export async function getRevision(id) {
  const row = await queryOne("SELECT * FROM content_revisions WHERE id = ?", [id]);
  if (!row) return null;
  try {
    return { ...row, data: JSON.parse(row.data) };
  } catch {
    return null;
  }
}

/** Fields whose values differ between two snapshots. */
export function diffFields(type, a, b) {
  const norm = (v) => (v == null ? "" : String(v));
  return REVISION_FIELDS[type].filter((f) => norm(a?.[f]) !== norm(b?.[f]));
}

/** Where the edit screen for a revisioned item lives. */
export function editUrl(type, entityId) {
  return {
    service: `/adminportal/services/${entityId}`,
    category: `/adminportal/categories/${entityId}`,
    post: `/adminportal/blog/${entityId}`,
    page: `/adminportal/pages/${entityId}`,
    custom_page: `/adminportal/pages/custom/${entityId}`,
    settings: "/adminportal/settings",
  }[type];
}
