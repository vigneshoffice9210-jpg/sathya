import { apiRoute } from "@backend/lib/api";
import { getCurrentAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { loadConversations, loadMessages, markRead, parseConversation } from "@backend/lib/chat";

export const dynamic = "force-dynamic";

// GET /adminportal/api/chat?c=team&after=123  → new messages in that conversation + unread counts.
// Polled every few seconds by the chat screen. Viewing a conversation marks it as read.
async function handleGet(request) {
  const admin = await getCurrentAdmin();
  if (!admin || !can(admin, "chat")) return Response.json({ error: "Not signed in" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const conv = parseConversation(searchParams.get("c") || "team", admin.id);
  if (!conv) return Response.json({ error: "Unknown conversation" }, { status: 400 });
  const after = Math.max(0, Number.parseInt(searchParams.get("after") || "0", 10) || 0);

  const messages = await loadMessages(admin.id, conv, after);
  if (messages.length) await markRead(admin.id, conv.key, messages[messages.length - 1].id);
  const conversations = await loadConversations(admin.id);
  return Response.json({ messages, conversations }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = apiRoute("Team chat", handleGet);
