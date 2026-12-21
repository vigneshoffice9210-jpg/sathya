// Loading forms and submissions (server only). The rules themselves live in lib/form-builder.js.
import { cache } from "react";
import { query, queryOne } from "./db";
import { DEFAULT_SETTINGS, isInput } from "./form-builder";

const parse = (json, fallback) => {
  try {
    const v = JSON.parse(json);
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

export function shapeForm(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    title: row.title,
    description: row.description,
    fields: parse(row.fields, []),
    settings: { ...DEFAULT_SETTINGS, ...parse(row.settings, {}) },
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getFormById(id) {
  return shapeForm(await queryOne("SELECT * FROM forms WHERE id = ?", [id]));
}

/** An active form for the website, by slug (null if missing or switched off). */
export const getPublicForm = cache(async (slug) => {
  if (!/^[a-z0-9-]{1,80}$/.test(String(slug || ""))) return null;
  try {
    const form = shapeForm(await queryOne("SELECT * FROM forms WHERE slug = ? AND is_active = 1", [slug]));
    if (!form) return null;
    // Only what the browser needs: no email settings or recipients
    const { submit_label, success_message, redirect_url } = form.settings;
    return { slug: form.slug, title: form.title, description: form.description, fields: form.fields, settings: { submit_label, success_message, redirect_url } };
  } catch {
    return null;
  }
});

export async function listForms() {
  return query(
    `SELECT f.id, f.name, f.slug, f.title, f.is_active, f.updated_at,
            COUNT(s.id) AS total, SUM(s.status = 'new') AS unread, MAX(s.created_at) AS last_at
       FROM forms f LEFT JOIN form_submissions s ON s.form_id = f.id
      GROUP BY f.id ORDER BY f.name`
  );
}

export async function newSubmissionsTotal() {
  try {
    const row = await queryOne("SELECT COUNT(*) AS n FROM form_submissions WHERE status = 'new'");
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

export function shapeSubmission(row) {
  return { ...row, data: parse(row.data, []) };
}

/** The sender's name / email from the answers, for emails and lists. */
export function senderOf(fields, answers) {
  const byType = (t) => fields.find((f) => f.type === t && answers[f.key]);
  const nameField = fields.find((f) => isInput(f) && f.type === "text" && /name/i.test(`${f.key} ${f.label}`) && answers[f.key]);
  const emailField = byType("email");
  const name = nameField ? String(answers[nameField.key]) : "";
  return { name, firstName: name.split(/\s+/)[0] || "", email: emailField ? String(answers[emailField.key]) : "" };
}
