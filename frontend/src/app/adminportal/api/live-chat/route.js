import { apiRoute } from "@backend/lib/api";
import { getCurrentAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";
import { listLiveChats, liveCounts, liveUnreadTotal, loadLiveMessages, markLiveRead, shapeChatDetail, touchPresence } from "@backend/lib/livechat";

export const dynamic = "force-dynamic";

// GET /adminportal/api/live-chat?status=open&q=&chat=12&after=340
// → chat list, counts, and (when chat is given) its new messages. Viewing a chat marks it as read.
async function handleGet(request) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "livechat")) return Response.json({ error: "Not signed in" }, { status: 401 });
  await touchPresence(admin.id);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") === "closed" ? "closed" : "open";
  const q = (searchParams.get("q") || "").trim().slice(0, 100);
  const chatId = Number.parseInt(searchParams.get("chat") || "0", 10) || 0;
  const after = Math.max(0, Number.parseInt(searchParams.get("after") || "0", 10) || 0);

  let chat = null;
  let messages = [];
  if (chatId) {
    chat = await queryOne("SELECT * FROM live_chats WHERE id = ?", [chatId]);
    if (chat) {
      messages = await loadLiveMessages(chat.id, after, { forAdmin: true });
      if (messages.length) await markLiveRead(chat.id, messages.at(-1).id);
    }
  }
  const [chats, counts, unread] = await Promise.all([listLiveChats(status, q), liveCounts(), liveUnreadTotal()]);
  return Response.json(
    { chats, counts, unread, chat: shapeChatDetail(chat), missing: Boolean(chatId && !chat), messages },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export const GET = apiRoute("Website chat inbox", handleGet);
