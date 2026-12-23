// Website live chat: visitors talk to the team from the chat button on every public page.
// A visitor is identified only by a random token in an httpOnly cookie; the database stores its SHA-256 hash.
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { query, queryOne } from "./db";
import { getCategories, getSettings } from "./data";

export const CHAT_COOKIE = "sathya_chat";
export const ONLINE_WINDOW_SECONDS = 120; // an admin counts as online if an admin page polled within this time
const LIVECHAT_ROLES = ["administrator", "editor"]; // keep in step with PERMISSIONS.livechat

const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");

export function newChatToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export async function setChatCookie(token) {
  (await cookies()).set(CHAT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** This browser stops being linked to its chat (after it has ended, when the visitor starts a new one). */
export async function clearChatCookie() {
  (await cookies()).delete(CHAT_COOKIE);
}

/** The chat that belongs to this browser, or null. */
export async function getVisitorChat() {
  const token = (await cookies()).get(CHAT_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  return queryOne("SELECT * FROM live_chats WHERE token_hash = ?", [hashToken(token)]);
}

/**
 * Messages of one chat after a given id.
 * For visitors, team members are shown by first name only and never with internal ids.
 */
export async function loadLiveMessages(chatId, after = 0, { forAdmin = false } = {}) {
  const rows = await query(
    `SELECT m.id, m.sender, m.admin_id, m.body, m.created_at, a.name AS admin_name
       FROM live_chat_messages m LEFT JOIN admins a ON a.id = m.admin_id
      WHERE m.chat_id = ? AND m.id > ? ORDER BY m.id LIMIT 300`,
    [chatId, after]
  );
  return rows.map((r) => ({
    id: r.id,
    from: r.sender,
    name: r.sender === "admin" ? (forAdmin ? r.admin_name || "Former team member" : (r.admin_name || "Team").split(" ")[0]) : r.sender === "bot" ? "Assistant" : null,
    ...(forAdmin && { adminId: r.admin_id }),
    body: r.body,
    at: new Date(r.created_at).toISOString(),
  }));
}

export async function addLiveMessage(chatId, sender, body, adminId = null) {
  const res = await query(
    "INSERT INTO live_chat_messages (chat_id, sender, admin_id, body, created_at) VALUES (?, ?, ?, ?, UTC_TIMESTAMP())",
    [chatId, sender, adminId, body]
  );
  await query("UPDATE live_chats SET last_message_at = UTC_TIMESTAMP() WHERE id = ?", [chatId]);
  return res.insertId;
}

const lastTouch = new Map(); // admin id → when this server process last wrote it

/** Marks the admin as active (shown to visitors as "team online"). Never throws. Written at most every 20 seconds per admin. */
export async function touchPresence(adminId) {
  const now = Date.now();
  if (now - (lastTouch.get(adminId) || 0) < 20_000) return;
  lastTouch.set(adminId, now);
  try {
    await query(
      "INSERT INTO admin_presence (admin_id, last_seen_at) VALUES (?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE last_seen_at = UTC_TIMESTAMP()",
      [adminId]
    );
  } catch {}
}

/** True when someone who can answer website chats has an admin page open. */
export async function isTeamOnline() {
  try {
    const row = await queryOne(
      `SELECT COUNT(*) AS n FROM admin_presence p JOIN admins a ON a.id = p.admin_id
        WHERE a.is_active = 1 AND a.role IN (?) AND p.last_seen_at > UTC_TIMESTAMP() - INTERVAL ? SECOND`,
      [LIVECHAT_ROLES, ONLINE_WINDOW_SECONDS]
    );
    return Number(row?.n) > 0;
  } catch {
    return false;
  }
}

/** Number of chats with visitor messages the team hasn't read yet (shared inbox). */
export async function liveUnreadTotal() {
  try {
    const row = await queryOne(
      `SELECT COUNT(DISTINCT c.id) AS n FROM live_chats c
         JOIN live_chat_messages m ON m.chat_id = c.id AND m.sender = 'visitor' AND m.id > c.admin_last_read_id
        WHERE c.status = 'open'`
    );
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

/** Chat list for the admin inbox. */
export async function listLiveChats(status = "open", search = "") {
  const like = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await query(
    `SELECT c.id, c.visitor_name, c.visitor_email, c.status, c.page_url, c.created_at, c.last_message_at, c.enquiry_id,
            (SELECT COUNT(*) FROM live_chat_messages m WHERE m.chat_id = c.id AND m.sender = 'visitor' AND m.id > c.admin_last_read_id) AS unread,
            lm.body AS last_body, lm.sender AS last_sender
       FROM live_chats c
       LEFT JOIN live_chat_messages lm ON lm.id = (SELECT MAX(m.id) FROM live_chat_messages m WHERE m.chat_id = c.id)
      WHERE c.status = ? ${search ? "AND (c.visitor_name LIKE ? OR c.visitor_email LIKE ?)" : ""}
      ORDER BY c.last_message_at DESC LIMIT 100`,
    search ? [status, like, like] : [status]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.visitor_name,
    email: r.visitor_email,
    status: r.status,
    page: r.page_url,
    enquiryId: r.enquiry_id,
    unread: Number(r.unread || 0),
    preview: r.last_body ? `${r.last_sender === "visitor" ? "" : r.last_sender === "bot" ? "Assistant: " : "Team: "}${r.last_body.replace(/\[\[([^|\]]+)\|[^\]]+\]\]/g, "").replace(/\s+/g, " ").trim()}`.slice(0, 90) : "",
    createdAt: new Date(r.created_at).toISOString(),
    lastAt: new Date(r.last_message_at).toISOString(),
  }));
}

export async function liveCounts() {
  const rows = await query("SELECT status, COUNT(*) AS n FROM live_chats GROUP BY status");
  const out = { open: 0, closed: 0 };
  for (const r of rows) out[r.status] = Number(r.n);
  return out;
}

export async function markLiveRead(chatId, lastId) {
  await query("UPDATE live_chats SET admin_last_read_id = GREATEST(admin_last_read_id, ?) WHERE id = ?", [lastId, chatId]);
}

/** What the assistant knows about the business (settings + service list). */
export async function botContext() {
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);
  return {
    siteName: s.site_name,
    phone: s.phone,
    email: s.email,
    address: s.address,
    hours: s.business_hours,
    categories: categories.map((c) => ({ name: c.name, href: c.href, services: c.services.map((x) => ({ title: x.title, href: x.href })) })),
  };
}

/** Visitor details for the admin inbox. */
export function shapeChatDetail(c) {
  return c && {
    id: c.id,
    name: c.visitor_name,
    email: c.visitor_email,
    phone: c.visitor_phone,
    status: c.status,
    page: c.page_url,
    userAgent: c.user_agent,
    enquiryId: c.enquiry_id,
    createdAt: new Date(c.created_at).toISOString(),
    closedAt: c.closed_at ? new Date(c.closed_at).toISOString() : null,
  };
}
