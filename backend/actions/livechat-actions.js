"use server";

import { after } from "next/server";
import { query, queryOne } from "../lib/db";
import { emailTranscript, emailVisitorReply } from "../lib/mail";
import { requireAdmin } from "../lib/auth";
import { can } from "../lib/permissions";
import { logActivity } from "../lib/activity";
import { addLiveMessage, loadLiveMessages, markLiveRead, touchPresence } from "../lib/livechat";

const MAX_LEN = 2000;
const chatIdOf = (v) => {
  const id = Number.parseInt(v, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
};

async function loadChat(id) {
  return id ? queryOne("SELECT * FROM live_chats WHERE id = ?", [id]) : null;
}

/** Team reply to a visitor. Returns the new messages since `after`. */
export async function sendLiveReply(chatId, body, afterId = 0) {
  const admin = await requireAdmin({ perm: "livechat" });
  const chat = await loadChat(chatIdOf(chatId));
  if (!chat) return { ok: false, message: "This chat no longer exists." };
  if (chat.status !== "open") return { ok: false, message: "This chat is closed. Reopen it to reply." };
  const text = String(body ?? "").replace(/\u0000/g, "").trim().slice(0, MAX_LEN);
  if (!text) return { ok: false, message: "Type a reply first." };

  const recent = await queryOne(
    "SELECT COUNT(*) AS n FROM live_chat_messages WHERE admin_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 MINUTE",
    [admin.id]
  );
  if (Number(recent?.n) >= 30) return { ok: false, message: "You're sending messages too quickly. Wait a moment." };

  await addLiveMessage(chat.id, "admin", text, admin.id);
  await touchPresence(admin.id);
  after(() => emailVisitorReply(chat.id, admin.name, text)); // only if the visitor has left the site
  const messages = await loadLiveMessages(chat.id, Math.max(0, Number(afterId) || 0), { forAdmin: true });
  if (messages.length) await markLiveRead(chat.id, messages.at(-1).id);
  return { ok: true, messages };
}

export async function setLiveChatStatus(chatId, status) {
  const admin = await requireAdmin({ perm: "livechat" });
  if (!["open", "closed"].includes(status)) return { ok: false, message: "Unknown status." };
  const chat = await loadChat(chatIdOf(chatId));
  if (!chat) return { ok: false, message: "This chat no longer exists." };
  if (chat.status === status) return { ok: true };

  await query("UPDATE live_chats SET status = ?, closed_at = ? WHERE id = ?", [status, status === "closed" ? new Date() : null, chat.id]);
  await addLiveMessage(chat.id, "bot", status === "closed"
    ? "This chat has been closed. Thanks for talking to us! If you need anything else, start a new chat at any time."
    : "This chat has been reopened.");
  if (status === "closed") after(() => emailTranscript(chat.id));
  await logActivity(admin, status === "closed" ? "close" : "reopen", { type: "livechat", id: chat.id, summary: `Chat with ${chat.visitor_name}` });
  return { ok: true };
}

/** Copies the visitor and the transcript into Enquiries so it can be followed up like any lead. */
export async function saveLiveChatAsEnquiry(chatId) {
  const admin = await requireAdmin({ perm: "livechat" });
  if (!can(admin, "enquiries")) return { ok: false, message: "You don't have access to enquiries." };
  const chat = await loadChat(chatIdOf(chatId));
  if (!chat) return { ok: false, message: "This chat no longer exists." };
  if (chat.enquiry_id) {
    const exists = await queryOne("SELECT id FROM enquiries WHERE id = ?", [chat.enquiry_id]);
    if (exists) return { ok: true, enquiryId: chat.enquiry_id, message: "Already saved as an enquiry." };
  }

  const messages = await loadLiveMessages(chat.id, 0, { forAdmin: true });
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const transcript = messages
    .filter((m) => m.from !== "bot")
    .map((m) => `[${fmt.format(new Date(m.at))}] ${m.from === "visitor" ? chat.visitor_name : m.name}: ${m.body}`)
    .join("\n");
  const message = `Website chat${chat.page_url ? ` (started on ${chat.page_url})` : ""}\n\n${transcript}`.slice(0, 5000);

  const res = await query(
    `INSERT INTO enquiries (name, email, phone, service, message, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    // ip left empty so it does not count against the visitor's contact-form limit
    [chat.visitor_name, chat.visitor_email, chat.visitor_phone || "", "Website chat", message, null, chat.user_agent]
  );
  await query("UPDATE live_chats SET enquiry_id = ? WHERE id = ?", [res.insertId, chat.id]);
  await logActivity(admin, "create", { type: "enquiry", id: res.insertId, summary: `From website chat with ${chat.visitor_name}` });
  return { ok: true, enquiryId: res.insertId, message: "Saved to Enquiries." };
}

export async function deleteLiveChat(chatId) {
  const admin = await requireAdmin({ perm: "livechat" });
  if (admin.role !== "administrator") return { ok: false, message: "Only administrators can delete chats." };
  const chat = await loadChat(chatIdOf(chatId));
  if (!chat) return { ok: true };
  await query("DELETE FROM live_chats WHERE id = ?", [chat.id]);
  await logActivity(admin, "delete", { type: "livechat", id: chat.id, summary: `Chat with ${chat.visitor_name} (${chat.visitor_email})` });
  return { ok: true };
}
