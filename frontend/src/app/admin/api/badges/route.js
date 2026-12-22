import { apiRoute } from "@backend/lib/api";
import { getCurrentAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";
import { unreadTotal } from "@backend/lib/chat";
import { liveUnreadTotal, touchPresence } from "@backend/lib/livechat";
import { errorCount } from "@backend/lib/logs";
import { newSubmissionsTotal } from "@backend/lib/forms";

export const dynamic = "force-dynamic";

// Counts for the sidebar badges (new enquiries, unread chat), refreshed every 30 seconds.
async function handleGet() {
  const admin = await getCurrentAdmin();
  if (!admin) return Response.json({ error: "Not signed in" }, { status: 401 });
  const live = can(admin, "livechat");
  const [enq, chat, livechat, , errors, forms] = await Promise.all([
    can(admin, "enquiries") ? queryOne("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'") : null,
    unreadTotal(admin.id),
    live ? liveUnreadTotal() : 0,
    live ? touchPresence(admin.id) : null, // any open admin page keeps the "team online" status for visitors
    can(admin, "logs") ? errorCount() : 0,
    can(admin, "forms") ? newSubmissionsTotal() : 0,
  ]);
  return Response.json({ enquiries: Number(enq?.n || 0), chat, livechat, errors, forms }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = apiRoute("Sidebar badges", handleGet);
