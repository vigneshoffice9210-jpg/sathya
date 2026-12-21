import { getCurrentAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";
import { unreadTotal } from "@backend/lib/chat";
import { liveUnreadTotal, touchPresence } from "@backend/lib/livechat";

export const dynamic = "force-dynamic";

// Counts for the sidebar badges (new enquiries, unread chat), refreshed every 30 seconds.
export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return Response.json({ error: "Not signed in" }, { status: 401 });
  const live = can(admin, "livechat");
  const [enq, chat, livechat] = await Promise.all([
    can(admin, "enquiries") ? queryOne("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'") : null,
    unreadTotal(admin.id),
    live ? liveUnreadTotal() : 0,
    live ? touchPresence(admin.id) : null, // any open admin page keeps the "team online" status for visitors
  ]);
  return Response.json({ enquiries: Number(enq?.n || 0), chat, livechat }, { headers: { "Cache-Control": "no-store" } });
}
