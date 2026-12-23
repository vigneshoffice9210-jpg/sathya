// Outgoing email: contact form, newsletter and website-chat notifications. Every send is written to Admin → Error logs.
// Server details come from Admin → Site settings → Email (password stored encrypted), falling back to the
// SMTP_* / MAIL_* values in backend/.env. Nothing here throws: a failed email never breaks the action that sent it.
import nodemailer from "nodemailer";
import { query } from "./db";
import { decryptSecret } from "./secret";
import { DEFAULT_SETTINGS } from "./defaults";
import { EMAIL_RE } from "./validation";
import { logEvent } from "./logs";
import { fillTemplate as fillFormTemplate } from "./form-builder";
import { allowVisitorEmail, safeDisplayName } from "./guard";

/** Reply-To that can't smuggle in a second address through the display name. */
const replyAddress = (name, email) => (email ? { name: safeDisplayName(name), address: email } : undefined);

/**
 * A visitor-typed name, only if it looks like a person's name (letters, spaces, ' and -),
 * so thank-you emails can't be used to deliver a link or advert to someone else's inbox.
 */
export function personName(name) {
  const n = String(name || "").trim().replace(/\s+/g, " ");
  return /^[\p{L}][\p{L}\p{M} '’.-]{0,59}$/u.test(n) && !/\.\S/.test(n) ? n : "";
}
const firstNameOf = (name) => personName(name).split(" ")[0] || "there";

const SITE_URL = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const TEAM_EMAIL_EVERY_MINUTES = 10; //    at most one "visitor wrote again" email per chat in this time
const VISITOR_EMAIL_EVERY_MINUTES = 10; // at most one "you have a reply" email per chat in this time
const VISITOR_AWAY_SECONDS = 90; //        visitor counts as gone if their chat window hasn't checked in for this long

const splitEmails = (v) => String(v || "").split(/[,;\s]+/).map((e) => e.trim()).filter((e) => EMAIL_RE.test(e));

/** All email-related settings (raw, from the database). */
export async function loadMailSettings() {
  try {
    const rows = await query("SELECT setting_key, setting_value FROM settings WHERE setting_key LIKE 'smtp\\_%' OR setting_key LIKE 'mail\\_%' OR setting_key LIKE 'chat\\_%' OR setting_key LIKE 'form\\_%' OR setting_key LIKE 'newsletter\\_%' OR setting_key IN ('notify_to', 'email', 'phone', 'site_name')");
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

/** Sends one email. Returns { ok } or { ok: false, error } – never throws. Logged either way. */
export async function sendMail(cfg, { to, subject, text, replyTo, kind = "Email" }) {
  if (!cfg) return { ok: false, error: "Email isn't set up yet." };
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
  if (!recipients.length) return { ok: false, error: "No recipient." };
  const list = recipients.join(", ");
  try {
    await transport(cfg).sendMail({ from: cfg.from, to: list, replyTo: replyTo || cfg.replyTo, subject, text });
    logEvent("info", "email", `${kind} sent to ${list}`, { details: `Subject: ${subject}\nServer: ${cfg.host}:${cfg.port} (${cfg.secure})` });
    return { ok: true };
  } catch (err) {
    const error = friendlyError(err);
    console.error("[mail] send failed:", err.code || "", err.message);
    logEvent("error", "email", `${kind} to ${list} failed: ${error}`, {
      details: [`Subject: ${subject}`, `Server: ${cfg.host}:${cfg.port} (${cfg.secure}), login: ${cfg.user || "none"}`, `Error: ${err.code || ""} ${err.responseCode || ""} ${err.message || err}`, err.response && `Server said: ${err.response}`].filter(Boolean).join("\n"),
    });
    return { ok: false, error };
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

/* ---------------- Contact form & newsletter ---------------- */

/** Replaces {name}, {service}, {site}, {phone}, {email} in the auto-reply text. */
export function fillTemplate(text, vars) {
  return String(text || "").replace(/\{(name|first_name|service|site|phone|email)\}/g, (_, k) => vars[k] ?? "");
}

/** New enquiry → tell the team (Site settings → Email → Contact form). */
export async function sendEnquiryEmail(enquiry) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg || s.form_notify === "0") return false;
  const to = splitEmails(s.form_notify_to).length ? splitEmails(s.form_notify_to) : cfg.notify;
  if (!to.length) return false;
  const res = await sendMail(cfg, {
    kind: "Enquiry notification",
    to,
    replyTo: replyAddress(enquiry.name, enquiry.email),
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
      `View in admin: ${SITE_URL}/adminportal/enquiries/${enquiry.id}`,
      "(Reply to this email to answer the customer directly.)",
    ].join("\n"),
  });
  return res.ok;
}

/** New enquiry → thank the customer (optional). */
export async function sendEnquiryAutoReply(enquiry) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg || s.form_autoreply !== "1") return false;
  const vars = { name: personName(enquiry.name) || "there", first_name: firstNameOf(enquiry.name), service: enquiry.service, site: s.site_name || "our team", phone: s.phone || "", email: s.email || "" };
  const res = await sendMail(cfg, {
    kind: "Thank-you email",
    to: enquiry.email,
    subject: fillTemplate(s.form_autoreply_subject || DEFAULT_SETTINGS.form_autoreply_subject, vars).slice(0, 200),
    text: fillTemplate(s.form_autoreply_message || DEFAULT_SETTINGS.form_autoreply_message, vars),
  });
  return res.ok;
}

/** New newsletter subscriber → optional team notification and welcome email. */
/** welcome: false skips the welcome email (used when the site-wide limit on visitor emails is reached). */
export async function sendSubscriberEmails(email, { welcome = true } = {}) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg) return;
  const site = s.site_name || "our website";
  if (s.newsletter_notify === "1" && cfg.notify.length) {
    await sendMail(cfg, { kind: "Subscriber notification", to: cfg.notify, subject: `New newsletter subscriber: ${email}`, text: `${email} subscribed to the newsletter on ${site}.\n\nAll subscribers: ${SITE_URL}/adminportal/subscribers` });
  }
  if (welcome && s.newsletter_welcome === "1") {
    await sendMail(cfg, {
      kind: "Welcome email",
      to: email,
      subject: `Welcome to the ${site} newsletter`,
      text: [`Hi,`, "", `Thanks for subscribing to updates from ${site}. We'll only email you when we have something useful to share.`, "", `If this wasn't you, just ignore this email or reply and we'll remove you.`, "", `– ${site}`].join("\n"),
    });
  }
}

/* ---------------- Website chat ---------------- */

const chatLink = (id) => `${SITE_URL}/adminportal/live-chat?chat=${id}`;

/** A visitor started a chat → tell the team. */
export async function sendLiveChatEmail(chat) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg?.notify.length || s.chat_notify_new === "0") return false;
  const res = await sendMail(cfg, {
    kind: "New chat notification",
    to: cfg.notify,
    replyTo: replyAddress(chat.name, chat.email),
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
    kind: "Chat reminder",
    to: cfg.notify,
    replyTo: replyAddress(chat.visitor_name, chat.visitor_email),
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
    kind: "Chat reply to visitor",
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
    kind: "Chat transcript",
    to: chat.visitor_email,
    subject: `Your chat with ${site}`,
    text: [`Hi ${chat.visitor_name.split(/\s+/)[0]},`, "", `Thanks for chatting with ${site}. Here's a copy of the conversation:`, "", ...lines, "", "Reply to this email if you have any other questions.", "", `– ${site}`].join("\n"),
  });
  return res.ok;
}

/* ---------------- Form builder (Admin → Forms) ---------------- */

/**
 * A visitor sent a form → email the team and, if switched on, thank the visitor.
 * form: full form (with settings); rows: [{ key, label, value }]; sender: { name, firstName, email }
 */
export async function sendFormEmails(form, submissionId, rows, sender) {
  const s = await loadMailSettings();
  const cfg = mailConfig(s);
  if (!cfg) return;
  const site = s.site_name || "our website";
  // Team email: may use any answer. Built-in values are spread last so a question keyed "site" can't replace them.
  const builtIn = { form: form.name, site, name: sender.name, first_name: sender.firstName || "there", email: sender.email };
  const vars = { ...Object.fromEntries(rows.map((r) => [r.key, r.value])), ...builtIn };
  // Thank-you email goes to a visitor-typed address: built-in placeholders only, with a checked name
  const visitorVars = { form: form.name, site, name: personName(sender.name) || "there", first_name: firstNameOf(sender.name), email: sender.email };
  const set = form.settings;

  if (set.notify === "1") {
    const to = splitEmails(set.notify_to).length ? splitEmails(set.notify_to) : cfg.notify;
    if (to.length) {
      await sendMail(cfg, {
        kind: `“${form.name}” form notification`,
        to,
        replyTo: replyAddress(sender.name, sender.email),
        subject: fillFormTemplate(set.notify_subject || "New {form} submission", vars).slice(0, 200),
        text: [
          `New submission from the “${form.name}” form:`,
          "",
          ...rows.map((r) => `${r.label}:\n${r.value || "–"}\n`),
          `View in admin: ${SITE_URL}/adminportal/forms/${form.id}/submissions/${submissionId}`,
          sender.email ? "(Reply to this email to answer the sender directly.)" : "",
        ].join("\n"),
      });
    }
  }
  if (set.autoreply === "1" && sender.email && (await allowVisitorEmail("form thank-you"))) {
    await sendMail(cfg, {
      kind: `“${form.name}” thank-you email`,
      to: sender.email,
      subject: fillFormTemplate(set.autoreply_subject, visitorVars).slice(0, 200),
      text: fillFormTemplate(set.autoreply_message, visitorVars),
    });
  }
}
