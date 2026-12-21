// Outgoing email: enquiry and website-chat notifications.
// Server details come from Admin → Site settings → Email (password stored encrypted), falling back to the
// SMTP_* / MAIL_* values in backend/.env. Nothing here throws: a failed email never breaks the action that sent it.
import nodemailer from "nodemailer";
import { query } from "./db";
import { decryptSecret } from "./secret";
import { DEFAULT_SETTINGS } from "./defaults";
import { EMAIL_RE } from "./validation";

const SITE_URL = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const TEAM_EMAIL_EVERY_MINUTES = 10; //    at most one "visitor wrote again" email per chat in this time
const VISITOR_EMAIL_EVERY_MINUTES = 10; // at most one "you have a reply" email per chat in this time
const VISITOR_AWAY_SECONDS = 90; //        visitor counts as gone if their chat window hasn't checked in for this long

const splitEmails = (v) => String(v || "").split(/[,;\s]+/).map((e) => e.trim()).filter((e) => EMAIL_RE.test(e));

/** All email-related settings (raw, from the database). */
export async function loadMailSettings() {
  try {
    const rows = await query("SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'smtp\\_%' OR setting_key LIKE 'mail\\_%' OR setting_key LIKE 'chat\\_%' OR setting_key IN ('notify_to', 'email', 'site_name')");
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** The SMTP connection to use, or null when email isn't set up. */
export function mailConfig(s) {
  if (s.mail_enabled === "1" && s.smtp_host) {
    return {
      source: "settings",
      host: s.smtp_host,
      port: Number(s.smtp_port) || 587,
      secure: s.smtp_secure || "starttls",
      user: s.smtp_user,
      pass: decryptSecret(s.smtp_pass),
      from: s.mail_from ? `"${(s.mail_from_name || s.site_name || "Website").replace(/"/g, "")}" <${s.mail_from}>` : s.smtp_user,
      replyTo: s.mail_from || s.email,
      notify: splitEmails(s.notify_to).length ? splitEmails(s.notify_to) : splitEmails(s.email),
    };
  }
  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT || 587);
    return {
      source: "env",
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465 ? "ssl" : "starttls",
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      replyTo: process.env.MAIL_FROM || s.email,
      notify: splitEmails(process.env.MAIL_TO),
    };
  }
  return null;
}

function transport(cfg) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure === "ssl",
    requireTLS: cfg.secure === "starttls",
    ignoreTLS: cfg.secure === "none",
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

/** Sends one email. Returns { ok } or { ok: false, error } – never throws. */
export async function sendMail(cfg, { to, subject, text, replyTo }) {
  if (!cfg) return { ok: false, error: "Email isn't set up yet." };
  const recipients = Array.isArray(to) ? to : [to];
  if (!recipients.length) return { ok: false, error: "No recipient." };
  try {
    await transport(cfg).sendMail({ from: cfg.from, to: recipients.join(", "), replyTo: replyTo || cfg.replyTo, subject, text });
    return { ok: true };
  } catch (err) {
    console.error("[mail] send failed:", err.code || "", err.message);
    return { ok: false, error: friendlyError(err) };
  }
}

function friendlyError(err) {
  const m = `${err.code || ""} ${err.responseCode || ""} ${err.message || ""}`;
  if (/EAUTH|535|534|Invalid login|Username and Password/i.test(m)) return "The mail server rejected the username or password. For Gmail and Outlook, use an app password.";
  if (/ENOTFOUND|EAI_AGAIN/i.test(m)) return "The mail server address couldn't be found. Check the SMTP host.";
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|Greeting never received/i.test(m)) return "Couldn't connect to the mail server. Check the host, port and security type (587 + STARTTLS or 465 + SSL).";
  if (/certificate|self.signed|wrong version number|SSL routines/i.test(m)) return "The secure connection failed. Try the other security option (STARTTLS on 587, SSL on 465).";
  if (/550|553|554|sender|not owned|relay/i.test(m)) return "The mail server refused the sender address. Use an address that belongs to the SMTP account.";
  return `The email couldn't be sent: ${String(err.message || err).slice(0, 160)}`;
}

/* ---------------- Enquiries ---------------- */

export async function sendEnquiryEmail(enquiry) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg?.notify.length) return false;
  const res = await sendMail(cfg, {
    to: cfg.notify,
    replyTo: `${enquiry.name} <${enquiry.email}>`,
    subject: `New enquiry: ${enquiry.service} – ${enquiry.name}`,
    text: [
      `Name:    ${enquiry.name}`,
      `Email:   ${enquiry.email}`,
      `Phone:   ${enquiry.phone}`,
      `Service: ${enquiry.service}`,
      `Budget:  ${enquiry.budget || "Not specified"}`,
      "",
      "Project details:",
      enquiry.message,
      "",
      `View in admin: ${SITE_URL}/admin/enquiries/${enquiry.id}`,
    ].join("\n"),
  });
  return res.ok;
}

/* ---------------- Website chat ---------------- */

const chatLink = (id) => `${SITE_URL}/admin/live-chat?chat=${id}`;

/** A visitor started a chat → tell the team. */
export async function sendLiveChatEmail(chat) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg?.notify.length || s.chat_notify_new === "0") return false;
  const res = await sendMail(cfg, {
    to: cfg.notify,
    replyTo: `${chat.name} <${chat.email}>`,
    subject: `New website chat – ${chat.name}`,
    text: [
      `${chat.name} started a chat on the website${chat.page ? ` (page: ${chat.page})` : ""}.`,
      "",
      `Email: ${chat.email}`,
      `Phone: ${chat.phone || "–"}`,
      "",
      "Message:",
      chat.message,
      "",
      `Reply in the admin: ${chatLink(chat.id)}`,
      "(Replying to this email writes to the visitor directly instead.)",
    ].join("\n"),
  });
  if (res.ok) await query("UPDATE live_chats SET team_notified_at = UTC_TIMESTAMP() WHERE id = ?", [chat.id]).catch(() => {});
  return res.ok;
}

/** The visitor wrote again while no one from the team is online → remind the team (throttled per chat). */
export async function notifyTeamOfVisitorMessage(chatId, text) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg?.notify.length || s.chat_notify_messages === "0") return false;
  // Claim the slot first so two quick messages don't both send
  const claim = await query(
    `UPDATE live_chats SET team_notified_at = UTC_TIMESTAMP()
      WHERE id = ? AND status = 'open' AND (team_notified_at IS NULL OR team_notified_at < UTC_TIMESTAMP() - INTERVAL ? MINUTE)`,
    [chatId, TEAM_EMAIL_EVERY_MINUTES]
  );
  if (!claim.affectedRows) return false;
  const [chat] = await query("SELECT id, visitor_name, visitor_email FROM live_chats WHERE id = ?", [chatId]);
  const res = await sendMail(cfg, {
    to: cfg.notify,
    replyTo: `${chat.visitor_name} <${chat.visitor_email}>`,
    subject: `New chat message from ${chat.visitor_name}`,
    text: [`${chat.visitor_name} is waiting for a reply in the website chat:`, "", text, "", `Reply in the admin: ${chatLink(chat.id)}`].join("\n"),
  });
  return res.ok;
}

/** The team replied but the visitor has left the site → email them the reply (throttled per chat). */
export async function emailVisitorReply(chatId, adminName, text) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg || s.chat_email_replies === "0") return false;
  const claim = await query(
    `UPDATE live_chats SET visitor_emailed_at = UTC_TIMESTAMP()
      WHERE id = ?
        AND (visitor_last_seen_at IS NULL OR visitor_last_seen_at < UTC_TIMESTAMP() - INTERVAL ? SECOND)
        AND (visitor_emailed_at IS NULL OR visitor_emailed_at < UTC_TIMESTAMP() - INTERVAL ? MINUTE)`,
    [chatId, VISITOR_AWAY_SECONDS, VISITOR_EMAIL_EVERY_MINUTES]
  );
  if (!claim.affectedRows) return false; // still on the page (they'll see it live) or emailed recently
  const [chat] = await query("SELECT id, visitor_name, visitor_email, page_url FROM live_chats WHERE id = ?", [chatId]);
  const site = s.site_name || "our website";
  const res = await sendMail(cfg, {
    to: chat.visitor_email,
    subject: `${site}: you have a reply to your chat`,
    text: [
      `Hi ${chat.visitor_name.split(/\s+/)[0]},`,
      "",
      `${adminName.split(/\s+/)[0]} from ${site} replied to your chat:`,
      "",
      text,
      "",
      `You can reply to this email, or continue the chat on our website: ${SITE_URL}${chat.page_url || "/"}`,
      "",
      `– ${site}`,
    ].join("\n"),
  });
  return res.ok;
}

/** A chat was closed → optionally send the visitor a copy of the conversation. */
export async function emailTranscript(chatId) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg || s.chat_transcript !== "1") return false;
  const [chat] = await query("SELECT id, visitor_name, visitor_email FROM live_chats WHERE id = ?", [chatId]);
  if (!chat) return false;
  const rows = await query(
    `SELECT m.sender, m.body, m.created_at, a.name AS admin_name FROM live_chat_messages m
       LEFT JOIN admins a ON a.id = m.admin_id WHERE m.chat_id = ? AND m.sender <> 'bot' ORDER BY m.id`,
    [chatId]
  );
  if (!rows.length) return false;
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const site = s.site_name || "our website";
  const lines = rows.map((r) => `[${fmt.format(new Date(r.created_at))}] ${r.sender === "visitor" ? "You" : (r.admin_name || "Team").split(" ")[0]}: ${r.body}`);
  const res = await sendMail(cfg, {
    to: chat.visitor_email,
    subject: `Your chat with ${site}`,
    text: [`Hi ${chat.visitor_name.split(/\s+/)[0]},`, "", `Thanks for chatting with ${site}. Here's a copy of the conversation:`, "", ...lines, "", "Reply to this email if you have any other questions.", "", `– ${site}`].join("\n"),
  });
  return res.ok;
}
