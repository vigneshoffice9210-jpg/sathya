import { apiRoute } from "@backend/lib/api";
import { getCurrentAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";

// Route handlers don't run the admin layout, so check the session here.
async function handleGet() {
  const admin = await getCurrentAdmin();
  if (!can(admin, "subscribers")) return new Response("Unauthorized", { status: 401 });
  const rows = await query("SELECT email, status, created_at FROM subscribers ORDER BY created_at DESC");
  // Quote every cell; prefix formula characters so spreadsheets don't execute them
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [
    ["Email", "Status", "Joined (UTC)"].map(cell).join(","),
    ...rows.map((r) => [r.email, r.status, new Date(r.created_at).toISOString()].map(cell).join(",")),
  ].join("\r\n");
  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

export const GET = apiRoute("Subscribers CSV download", handleGet);
