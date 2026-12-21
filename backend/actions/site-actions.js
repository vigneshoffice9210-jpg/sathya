"use server";

import { after } from "next/server";
import { query, queryOne } from "../lib/db";
import { sendEnquiryAutoReply, sendEnquiryEmail, sendSubscriberEmails } from "../lib/mail";
import { logEvent } from "../lib/logs";
import { requestInfo } from "../lib/request";
import { EMAIL_RE, validateEnquiry } from "../lib/validation";
import { BUDGET_OPTIONS } from "../lib/defaults";
import { getCategories } from "../lib/data";

const MAX_ENQUIRIES_PER_IP = 3;
const ENQUIRY_WINDOW_MINUTES = 10;

const str = (fd, key, max = 5000) => String(fd.get(key) ?? "").trim().slice(0, max);

/** Public contact form. Validates again on the server – never trust the browser. */
export async function submitEnquiry(formData) {
  // Honeypot: pretend success for bots
  if (str(formData, "website")) return { ok: true, message: "Thank you!" };

  const data = {
    name: str(formData, "name", 100),
    email: str(formData, "email", 190).toLowerCase(),
    phone: str(formData, "phone", 30),
    service: str(formData, "service", 160),
    budget: str(formData, "budget", 60),
    message: str(formData, "message", 2100),
    consent: formData.get("consent") === "on",
  };

  const errors = validateEnquiry(data);
  const categories = await getCategories();
  const allowedServices = new Set(["Other", ...categories.flatMap((c) => c.services.map((s) => s.title))]);
  if (data.service && !allowedServices.has(data.service)) errors.service = "Please choose the service you need.";
  if (data.budget && !BUDGET_OPTIONS.includes(data.budget)) data.budget = "";

  if (Object.keys(errors).length) {
    return { ok: false, message: "Please fix the highlighted fields and try again.", errors };
  }

  const { ip, userAgent } = await requestInfo();
  try {
    const recent = await queryOne(
      "SELECT COUNT(*) AS n FROM enquiries WHERE ip = ? AND created_at > (UTC_TIMESTAMP() - INTERVAL ? MINUTE)",
      [ip, ENQUIRY_WINDOW_MINUTES]
    );
    if (Number(recent?.n) >= MAX_ENQUIRIES_PER_IP) {
      return { ok: false, message: "You've sent several messages in a short time. Please wait a few minutes and try again." };
    }

    const result = await query(
      `INSERT INTO enquiries (name, email, phone, service, budget, message, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [data.name, data.email, data.phone, data.service, data.budget || null, data.message, ip, userAgent]
    );
    // Emails go out after the reply, so a slow mail server never keeps the visitor waiting
    const enquiry = { id: result.insertId, ...data };
    after(async () => {
      await sendEnquiryEmail(enquiry);
      await sendEnquiryAutoReply(enquiry);
    });
    return { ok: true, message: "Thank you! Your message has been sent." };
  } catch (err) {
    console.error("[enquiry] save failed:", err.code || err.message);
    logEvent("error", "form", `A contact form message from ${data.email} couldn't be saved`, { details: err, path: "/contact" });
    return { ok: false, message: "We couldn't send your message just now. Your details are saved – please try again in a moment, or call us." };
  }
}

export async function subscribeNewsletter(formData) {
  const email = str(formData, "email", 190).toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    return { ok: false, message: email ? "Enter a valid email, like name@company.com." : "Please enter your email address." };
  }
  try {
    const existing = await queryOne("SELECT status FROM subscribers WHERE email = ?", [email]);
    if (existing?.status === "subscribed") return { ok: true, message: "You're already subscribed – thank you!" };
    await query(
      "INSERT INTO subscribers (email, status) VALUES (?, 'subscribed') ON DUPLICATE KEY UPDATE status = 'subscribed'",
      [email]
    );
    after(() => sendSubscriberEmails(email));
    return { ok: true, message: "Thanks for subscribing! Watch your inbox." };
  } catch (err) {
    console.error("[newsletter] save failed:", err.code || err.message);
    logEvent("error", "form", `A newsletter sign-up (${email}) couldn't be saved`, { details: err });
    return { ok: false, message: "We couldn't subscribe you just now. Please try again shortly." };
  }
}
