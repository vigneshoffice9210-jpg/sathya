import { query, queryOne } from "./db";

// Internal team chat: one shared "team" channel plus private one-to-one conversations.

/** "team" or "u:<id>" → { key, peerId } (null if invalid or yourself). */
export function parseConversation(value, myId) {
  if (value === "team") return { key: "team", peerId: null };
  const m = /^u:(\d{1,10})$/.exec(String(value || ""));
  if (!m) return null;
  const peerId = Number(m[1]);
  return peerId && peerId !== myId ? { key: `u:${peerId}`, peerId } : null;
}

export function shapeMessage(row, myId) {
  return {
    id: Number(row.id),
    senderId: row.sender_id,
    senderName: row.sender_name,
    body: row.body,
    at: new Date(row.created_at).toISOString(),
    mine: row.sender_id === myId,
  };
}

export async function loadMessages(myId, conv, afterId = 0, limit = 100) {
  const where = conv.peerId
    ? "((m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?))"
    : "m.recipient_id IS NULL";
  const params = conv.peerId ? [myId, conv.peerId, conv.peerId, myId] : [];
  const rows = await query(
    `SELECT m.*, a.name AS sender_name FROM chat_messages m JOIN admins a ON a.id = m.sender_id
     WHERE ${where} AND m.id > ? ORDER BY m.id DESC LIMIT ?`,
    [...params, afterId, limit]
  );
  return rows.reverse().map((r) => shapeMessage(r, myId));
}

export async function markRead(myId, convKey, lastId) {
  if (!lastId) return;
  await query(
    `INSERT INTO chat_reads (admin_id, conversation, last_read_id) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE last_read_id = GREATEST(last_read_id, VALUES(last_read_id))`,
    [myId, convKey, lastId]
  );
}

/** Team channel + every other active team member, each with an unread count. */
export async function loadConversations(myId) {
  const [people, team, direct] = await Promise.all([
    query("SELECT id, name, role, last_login_at FROM admins WHERE is_active = 1 AND id <> ? ORDER BY name", [myId]),
    queryOne(
      `SELECT COUNT(*) AS n FROM chat_messages m
       WHERE m.recipient_id IS NULL AND m.sender_id <> ?
         AND m.id > COALESCE((SELECT last_read_id FROM chat_reads WHERE admin_id = ? AND conversation = 'team'), 0)`,
      [myId, myId]
    ),
    query(
      `SELECT m.sender_id AS peer, COUNT(*) AS n FROM chat_messages m
       LEFT JOIN chat_reads r ON r.admin_id = ? AND r.conversation = CONCAT('u:', m.sender_id)
       WHERE m.recipient_id = ? AND m.id > COALESCE(r.last_read_id, 0)
       GROUP BY m.sender_id`,
      [myId, myId]
    ),
  ]);
  const unreadBy = new Map(direct.map((d) => [d.peer, Number(d.n)]));
  return [
    { key: "team", name: "Team", role: null, unread: Number(team?.n || 0) },
    ...people.map((p) => ({ key: `u:${p.id}`, name: p.name, role: p.role, unread: unreadBy.get(p.id) || 0 })),
  ];
}

export async function unreadTotal(myId) {
  const list = await loadConversations(myId);
  return list.reduce((sum, c) => sum + c.unread, 0);
}
