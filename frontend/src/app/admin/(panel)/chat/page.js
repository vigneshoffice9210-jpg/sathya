import ChatApp from "@/components/admin/ChatApp";
import { requireAdmin } from "@backend/lib/auth";
import { loadConversations, loadMessages, markRead, parseConversation } from "@backend/lib/chat";

export const metadata = { title: "Team chat" };
export const dynamic = "force-dynamic";

export default async function ChatPage({ searchParams }) {
  const admin = await requireAdmin({ perm: "chat" });
  const { c } = await searchParams;
  const conv = parseConversation(c || "team", admin.id) || { key: "team", peerId: null };
  const messages = await loadMessages(admin.id, conv);
  if (messages.length) await markRead(admin.id, conv.key, messages.at(-1).id);
  const conversations = await loadConversations(admin.id);

  return (
    <>
      <div className="a-head">
        <h1>Team chat</h1>
        <p className="a-muted">Talk to the whole team in the team channel, or message one person privately. Only signed-in team members can see these messages.</p>
      </div>
      <ChatApp
        me={{ id: admin.id, name: admin.name }}
        initialConversations={conversations}
        initialConv={conv.key}
        initialMessages={messages}
      />
    </>
  );
}
