"use server";

import { revalidatePath } from "next/cache";
import { query } from "../lib/db";
import { requireAdmin } from "../lib/auth";
import { logActivity } from "../lib/activity";

const MODES = {
  info: { sql: "DELETE FROM system_logs WHERE level = 'info'", label: "Cleared info entries (sent emails)" },
  old: { sql: "DELETE FROM system_logs WHERE created_at < UTC_TIMESTAMP() - INTERVAL 30 DAY", label: "Cleared log entries older than 30 days" },
  all: { sql: "DELETE FROM system_logs", label: "Cleared the whole error log" },
};

export async function clearLogsAction(fd) {
  const admin = await requireAdmin({ perm: "logs" });
  const mode = MODES[String(fd.get("mode"))] ? String(fd.get("mode")) : "old";
  const res = await query(MODES[mode].sql);
  await logActivity(admin, "delete", { type: "logs", id: 0, summary: `${MODES[mode].label} (${res.affectedRows} removed)` });
  revalidatePath("/adminportal/logs");
}
