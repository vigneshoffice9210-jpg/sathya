import { apiRoute } from "@backend/lib/api";
import { getCurrentAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { query } from "@backend/lib/db";
import { getFormById, shapeSubmission } from "@backend/lib/forms";
import { isInput } from "@backend/lib/form-builder";
import { logActivity } from "@backend/lib/activity";

export const dynamic = "force-dynamic";

// Spreadsheet apps run cells starting with = + - @ as formulas: prefix them so a visitor can't plant one
const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

async function handleGet(req, { params }) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "forms")) return new Response("Not allowed", { status: 403 });
  const id = Number.parseInt((await params).id, 10);
  const form = Number.isFinite(id) ? await getFormById(id) : null;
  if (!form) return new Response("Form not found", { status: 404 });
  const status = ["new", "read", "archived"].includes(new URL(req.url).searchParams.get("status")) ? new URL(req.url).searchParams.get("status") : "";

  const rows = (await query(`SELECT * FROM form_submissions WHERE form_id = ? ${status ? "AND status = ?" : ""} ORDER BY id DESC LIMIT 20000`, status ? [id, status] : [id])).map(shapeSubmission);
  // Columns: current questions first, then any older ones that only exist in past submissions
  const cols = form.fields.filter(isInput).map((f) => ({ key: f.key, label: f.label }));
  for (const r of rows) for (const d of r.data) if (!cols.some((c) => c.key === d.key)) cols.push({ key: d.key, label: d.label });

  const lines = [
    ["Submitted (IST)", "Status", ...cols.map((c) => c.label), "Page", "IP"].map(csvCell).join(","),
    ...rows.map((r) => {
      const when = new Date(new Date(r.created_at).getTime() + 330 * 60000).toISOString().replace("T", " ").slice(0, 16);
      return [when, r.status, ...cols.map((c) => r.data.find((d) => d.key === c.key)?.value ?? ""), r.page_url || "", r.ip || ""].map(csvCell).join(",");
    }),
  ];
  await logActivity(admin, "update", { type: "form", id, summary: `Downloaded ${rows.length} submission(s) of “${form.name}” as CSV` });
  const file = `${form.slug}-submissions-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" },
  });
}

export const GET = apiRoute("Form CSV download", handleGet);
