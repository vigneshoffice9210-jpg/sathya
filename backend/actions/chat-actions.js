"use server";

import { query, queryOne } from "../lib/db";
import { requireAdmin } from "../lib/auth";
import { parseConversation, shapeMessage } from "../lib/chat";

const MAX_LEN = 2000;

/** Sends a message to the team channel ("team") or one person ("u:<id>"). */
export async function sendChatMessage(conversation, body) {
  const admin = await requireAdmin({ perm: "chat" });
  const text = String(body ?? "").trim().slice(0, MAX_LEN);
  if (!text) return { ok: false, message: "Type a message first." };

  const conv = parseConversation(conversation, admin.id);
  if (!conv) return { ok: false, message: "Choose who to send the message to." };
  if (conv.peerId) {
    const peer = await queryOne("SELECT id FROM admins WHERE id = ? AND is_active = 1", [conv.peerId]);
    if (!peer) return { ok: false, message: "That person no longer has access." };
  }

  // Light flood protection: at most 20 messages a minute per person
  const recent = await queryOne(
    "SELECT COUNT(*) AS n FROM chat_messages WHERE sender_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 MINUTE",
    [admin.id]
  );
  if (Number(recent?.n) >= 20) return { ok: false, message: "You're sending messages too quickly. Wait a moment." };

  const res = await query(
    "INSERT INTO chat_messages (sender_id, recipient_id, body, created_at) VALUES (?, ?, ?, UTC_TIMESTAMP())",
    [admin.id, conv.peerId, text]
  );
  await query(
    `INSERT INTO chat_reads (admin_id, conversation, last_read_id) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE last_read_id = GREATEST(last_read_id, VALUES(last_read_id))`,
    [admin.id, conv.key, res.insertId]
  );
  const row = await queryOne(
    "SELECT m.*, a.name AS sender_name FROM chat_messages m JOIN admins a ON a.id = m.sender_id WHERE m.id = ?",
    [res.insertId]
  );
  return { ok: true, message: shapeMessage(row, admin.id) };
}
