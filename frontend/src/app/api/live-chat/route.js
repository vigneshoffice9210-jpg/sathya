import { query, queryOne } from "@backend/lib/db";
import { getSettings } from "@backend/lib/data";
import { requestInfo } from "@backend/lib/request";
import { EMAIL_RE } from "@backend/lib/validation";
import { botAnswer } from "@backend/lib/chatbot";
import { after } from "next/server";
import { logEvent } from "@backend/lib/logs";
import { formTokenProblem, hit } from "@backend/lib/guard";
import { notifyTeamOfVisitorMessage, sendLiveChatEmail } from "@backend/lib/mail";
import {
  addLiveMessage, botContext, clearChatCookie, getVisitorChat, isTeamOnline, loadLiveMessages, newChatToken, setChatCookie,
} from "@backend/lib/livechat";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_LEN = 1000;
const MAX_CHATS_PER_IP_HOUR = 5;
const MAX_CHATS_PER_IP_DAY = 15;
const MAX_MESSAGES_PER_MINUTE = 15;
const MAX_VISITOR_MESSAGES_PER_CHAT = 200;
const BOT_QUIET_MINUTES = 15; // the assistant stays quiet while a person from the team is replying

const json = (data, status = 200) => Response.json(data, { status, headers: NO_STORE });
const fail = (message, status = 400, extra = {}) => json({ ok: false, message, ...extra }, status);
const clean = (v, max) => String(v ?? "").replace(/\u0000/g, "").trim().slice(0, max);

/** Only accept JSON posted by pages of this website (blocks cross-site form posts). */
function sameOrigin(request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Remembers that the visitor's chat window is open (used to decide whether to email them our replies). */
async function touchVisitor(chatId) {
  await query(
    "UPDATE live_chats SET visitor_last_seen_at = UTC_TIMESTAMP() WHERE id = ? AND (visitor_last_seen_at IS NULL OR visitor_last_seen_at < UTC_TIMESTAMP() - INTERVAL 20 SECOND)",
    [chatId]
  ).catch(() => {});
}

async function chatState(chat, afterId, markSeen) {
  const messages = await loadLiveMessages(chat.id, afterId);
  const lastId = messages.at(-1)?.id || 0;
  if (markSeen && lastId > chat.visitor_last_read_id) {
    await query("UPDATE live_chats SET visitor_last_read_id = ? WHERE id = ?", [lastId, chat.id]);
  }
  const unread = markSeen
    ? 0
    : Number((await queryOne(
        "SELECT COUNT(*) AS n FROM live_chat_messages WHERE chat_id = ? AND sender = 'admin' AND id > ?",
        [chat.id, chat.visitor_last_read_id]
      ))?.n || 0);
  return { chat: { status: chat.status, name: chat.visitor_name }, messages, unread };
}

// GET /api/live-chat?after=12&seen=1 → this visitor's chat (if any), new messages, and whether the team is online.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const afterId = Math.max(0, Number.parseInt(searchParams.get("after") || "0", 10) || 0);
  try {
    const [chat, online] = await Promise.all([getVisitorChat(), isTeamOnline()]);
    if (!chat) return json({ chat: null, messages: [], unread: 0, online });
    // A chat that ended over a day ago is forgotten: the visitor gets a fresh start
    if (chat.status === "closed" && chat.closed_at && Date.now() - new Date(chat.closed_at).getTime() > 24 * 3600_000) {
      await clearChatCookie();
      return json({ chat: null, messages: [], unread: 0, online });
    }
    await touchVisitor(chat.id);
    return json({ ...(await chatState(chat, afterId, searchParams.get("seen") === "1")), online });
  } catch (err) {
    console.error("[live-chat] GET failed:", err.code || err.message);
    logEvent("error", "chat", "The website chat couldn't load messages", { details: err });
    return fail("Chat is unavailable right now.", 503);
  }
}

// POST { action: "start" | "send" | "end", ... }
export async function POST(request) {
  if (!sameOrigin(request)) return fail("Not allowed.", 403);
  if (!(request.headers.get("content-type") || "").includes("application/json")) return fail("Unsupported request.", 415);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Unsupported request.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Unsupported request.");

  try {
    const settings = await getSettings();
    if (settings.chat_enabled === "0") return fail("Chat is switched off at the moment. Please use the contact form.", 403);
    const afterId = Math.max(0, Number.parseInt(body.after, 10) || 0);

    if (body.action === "start") return await start(body, settings);
    if (body.action === "send") return await send(body, settings, afterId);
    if (body.action === "end") {
      const chat = await getVisitorChat();
      if (chat?.status === "open") {
        await addLiveMessage(chat.id, "bot", "The visitor ended the chat.");
        await query("UPDATE live_chats SET status = 'closed', closed_at = UTC_TIMESTAMP() WHERE id = ?", [chat.id]);
      }
      return json({ ok: true });
    }
    // "Start a new chat" after one ended: forget the old one, so it doesn't come back on every page
    if (body.action === "forget") {
      const chat = await getVisitorChat();
      if (!chat || chat.status !== "open") await clearChatCookie();
      return json({ ok: true });
    }
    return fail("Unknown action.");
  } catch (err) {
    console.error("[live-chat] POST failed:", err.code || err.message);
    logEvent("error", "chat", "A website chat message couldn't be saved", { details: err });
    return fail("We couldn't send your message just now. Please try again in a moment.", 503);
  }
}

async function start(body, settings) {
  // Honeypot: pretend success for bots
  if (clean(body.website, 100)) return json({ ok: true, chat: { status: "open" }, messages: [] });
  // Signed token from the page: scripts posting directly get the same pretend success
  const tokenProblem = formTokenProblem(body.ft);
  if (tokenProblem?.fake) return json({ ok: true, chat: { status: "open" }, messages: [] });
  if (tokenProblem) return fail(tokenProblem.message, 400, { renew: !!tokenProblem.renew });

  const data = {
    name: clean(body.name, 100),
    email: clean(body.email, 190).toLowerCase(),
    phone: clean(body.phone, 30),
    message: clean(body.message, MAX_LEN),
    page: clean(body.page, 300),
  };
  const errors = {};
  if (data.name.length < 2) errors.name = "Please enter your name.";
  if (!EMAIL_RE.test(data.email)) errors.email = data.email ? "Enter a valid email, like name@company.com." : "Please enter your email so we can reply.";
  if (data.phone && !/^\+?[\d\s()-]{7,20}$/.test(data.phone)) errors.phone = "Enter a valid phone number, or leave it empty.";
  if (!data.message) errors.message = "Please type your question.";
  if (Object.keys(errors).length) return fail("Please check the highlighted fields.", 422, { errors });
  if (!data.page.startsWith("/")) data.page = null;

  const { ip, userAgent } = await requestInfo();
  // Counted atomically, so parallel requests can't all slip under the limit
  const hourly = await hit(`chat:ip:${ip}`, MAX_CHATS_PER_IP_HOUR, 3600);
  const daily = hourly.ok ? await hit(`chat:ipday:${ip}`, MAX_CHATS_PER_IP_DAY, 86400) : hourly;
  if (!hourly.ok || !daily.ok) {
    return fail("You've started several chats in a short time. Please wait a while, or use the contact form.", 429);
  }

  const { token, hash } = newChatToken();
  const res = await query(
    `INSERT INTO live_chats (token_hash, visitor_name, visitor_email, visitor_phone, page_url, ip, user_agent, created_at, last_message_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
    [hash, data.name, data.email, data.phone || null, data.page, ip, userAgent]
  );
  const chatId = res.insertId;
  await setChatCookie(token);
  await addLiveMessage(chatId, "visitor", data.message);

  const [ctx, online] = await Promise.all([botContext(), isTeamOnline()]);
  const answer = botAnswer(data.message, ctx);
  if (answer && !answer.handoff) await addLiveMessage(chatId, "bot", answer.text);
  const first = data.name.split(/\s+/)[0];
  await addLiveMessage(
    chatId,
    "bot",
    online
      ? `Thanks, ${first}! Someone from our team has been notified and will reply here in a moment.`
      : `Thanks, ${first}! ${settings.chat_offline || "Our team is away right now."} We'll reply to ${data.email}.`
  );

  await touchVisitor(chatId);
  after(() => sendLiveChatEmail({ id: chatId, ...data }));
  const chat = await queryOne("SELECT * FROM live_chats WHERE id = ?", [chatId]);
  return json({ ok: true, ...(await chatState(chat, 0, true)), online });
}

async function send(body, settings, afterId) {
  const chat = await getVisitorChat();
  if (!chat) return fail("Your chat has expired. Please start a new one.", 404, { reset: true });
  if (chat.status !== "open") return fail("This chat has ended. Start a new chat to message us again.", 409, { closed: true });

  const text = clean(body.body, MAX_LEN);
  if (!text) return fail("Type a message first.");

  const perMinute = await hit(`chat:msg:${chat.id}`, MAX_MESSAGES_PER_MINUTE, 60);
  if (!perMinute.ok) return fail("You're sending messages too quickly. Please wait a moment.", 429);
  const total = await queryOne("SELECT COUNT(*) AS n FROM live_chat_messages WHERE chat_id = ? AND sender = 'visitor'", [chat.id]);
  if (Number(total?.n) >= MAX_VISITOR_MESSAGES_PER_CHAT) {
    return fail("This chat has reached its message limit. Please start a new chat or use the contact form.", 429, { closed: true });
  }

  await addLiveMessage(chat.id, "visitor", text);
  await touchVisitor(chat.id);
  if (!(await isTeamOnline())) after(() => notifyTeamOfVisitorMessage(chat.id, text));

  // The assistant answers only while no one from the team is actively replying
  const teamActive = await queryOne(
    "SELECT id FROM live_chat_messages WHERE chat_id = ? AND sender = 'admin' AND created_at > UTC_TIMESTAMP() - INTERVAL ? MINUTE LIMIT 1",
    [chat.id, BOT_QUIET_MINUTES]
  );
  if (!teamActive) {
    const answer = botAnswer(text, await botContext());
    if (answer?.handoff) {
      const online = await isTeamOnline();
      await addLiveMessage(chat.id, "bot", online
        ? "I've let the team know. Someone will reply here shortly."
        : `${settings.chat_offline || "Our team is away right now."} We'll reply to ${chat.visitor_email}.`);
    } else if (answer) {
      await addLiveMessage(chat.id, "bot", answer.text);
    }
  }

  const fresh = await queryOne("SELECT * FROM live_chats WHERE id = ?", [chat.id]);
  return json({ ok: true, ...(await chatState(fresh, afterId, true)), online: await isTeamOnline() });
}
