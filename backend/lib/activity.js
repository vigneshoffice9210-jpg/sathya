import { query } from "./db";
import { requestInfo } from "./request";

export const ACTION_LABELS = {
  login: "Signed in",
  logout: "Signed out",
  login_failed: "Failed sign-in",
  create: "Created",
  update: "Updated",
  delete: "Deleted",
  publish: "Published",
  unpublish: "Unpublished",
  restore: "Restored a version",
  password: "Changed password",
  upload: "Uploaded a file",
  close: "Closed",
  reopen: "Reopened",
  two_factor: "Two-step sign-in",
};

export const ENTITY_LABELS = {
  account: "Account",
  enquiry: "Enquiry",
  service: "Service",
  category: "Category",
  post: "Blog post",
  page: "Page",
  custom_page: "Page",
  menu: "Menus",
  settings: "Site settings",
  user: "Team member",
  subscriber: "Subscriber",
  livechat: "Website chat",
  tracking: "Tags & tracking",
  google: "Google connection",
  logs: "Error logs",
  form: "Form",
  submission: "Form submission",
};

/**
 * Records who did what. Never throws: a logging failure must not break the action itself.
 * @param admin   { id, name } of the signed-in user (or null for anonymous events like failed sign-ins)
 */
export async function logActivity(admin, action, { type = null, id = null, summary = "" } = {}) {
  try {
    const { ip } = await requestInfo();
    await query(
      `INSERT INTO activity_log (admin_id, admin_name, action, entity_type, entity_id, summary, ip, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [admin?.id ?? null, (admin?.name || "").slice(0, 100), action, type, id == null ? null : String(id), String(summary).slice(0, 300), ip]
    );
  } catch (err) {
    console.error("[activity] could not write log:", err.code || err.message);
  }
}
