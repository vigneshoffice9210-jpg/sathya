import Link from "next/link";
import LiveChatInbox from "@/components/admin/LiveChatInbox";
import { requireAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { getSettings } from "@backend/lib/data";
import { can } from "@backend/lib/permissions";
import {
  isTeamOnline, listLiveChats, liveCounts, liveUnreadTotal, loadLiveMessages, markLiveRead, shapeChatDetail, touchPresence,
} from "@backend/lib/livechat";

export const metadata = { title: "Website chat" };
export const dynamic = "force-dynamic";

export default async function LiveChatPage({ searchParams }) {
  const admin = await requireAdmin({ perm: "livechat" });
  await touchPresence(admin.id);
  const sp = await searchParams;
  const status = sp.status === "closed" ? "closed" : "open";
  const chatId = Number.parseInt(sp.chat || "0", 10) || 0;

  const row = chatId ? await queryOne("SELECT * FROM live_chats WHERE id = ?", [chatId]) : null;
  const messages = row ? await loadLiveMessages(row.id, 0, { forAdmin: true }) : [];
  if (row && messages.length) await markLiveRead(row.id, messages.at(-1).id);
  const [chats, counts, unread, settings, online] = await Promise.all([
    listLiveChats(row ? row.status : status), liveCounts(), liveUnreadTotal(), getSettings(), isTeamOnline(),
  ]);

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Website chat</h1>
          <p className="a-muted">
            Conversations with visitors from the chat button on your website. The assistant answers common questions instantly; you take over by replying here.
          </p>
        </div>
        <div className="a-live__status">
          {settings.chat_enabled === "0" ? (
            <span className="a-pill a-pill--warn">Chat button is switched off</span>
          ) : (
            <span className={`a-pill${online ? " a-pill--ok" : ""}`}>{online ? "● Visitors see: team online" : "Visitors see: team away"}</span>
          )}
          {can(admin, "settings") && <Link href="/adminportal/settings#chat" className="a-btn a-btn--ghost a-btn--sm">Chat settings</Link>}
        </div>
      </div>
      <LiveChatInbox
        me={{ id: admin.id, name: admin.name }}
        canDelete={admin.role === "administrator"}
        canEnquiry={can(admin, "enquiries")}
        initial={{ status: row ? row.status : status, chats, counts, unread, chat: shapeChatDetail(row), messages }}
      />
    </>
  );
}
