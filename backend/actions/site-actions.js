"use server";

import { after } from "next/server";
import { query } from "../lib/db";
import { sendEnquiryAutoReply, sendEnquiryEmail, sendSubscriberEmails } from "../lib/mail";
import { logEvent } from "../lib/logs";
import { requestInfo } from "../lib/request";
import { EMAIL_RE, validateEnquiry } from "../lib/validation";
import { BUDGET_OPTIONS } from "../lib/defaults";
import { getCategories } from "../lib/data";
import { allowVisitorEmail, formTokenProblem, hit } from "../lib/guard";

const BUSY = "You've sent several messages in a short time. Please wait a few minutes and try again.";

const str = (fd, key, max = 5000) => String(fd.get(key) ?? "").trim().slice(0, max);

/** Public contact form. Validates again on the server – never trust the browser. */
export async function submitEnquiry(formData) {
  // Honeypot and signed form token: pretend success for bots
  if (str(formData, "website")) return { ok: true, message: "Thank you!" };
  const bot = formTokenProblem(formData.get("_ft"));
  if (bot?.fake) return { ok: true, message: "Thank you!" };
  if (bot) return bot;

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
    // Atomic limits: per address (3 per 10 min, 10 per day) and per email (5 per day)
    for (const [key, limit, secs] of [[`enquiry:ip:${ip}`, 3, 600], [`enquiry:ipday:${ip}`, 10, 86400], [`enquiry:email:${data.email}`, 5, 86400]]) {
      if (!(await hit(key, limit, secs)).ok) return { ok: false, message: BUSY };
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
      // The thank-you goes to an address the visitor typed: capped site-wide so it can't be used to spam people
      if (await allowVisitorEmail("enquiry thank-you")) await sendEnquiryAutoReply(enquiry);
    });
    return { ok: true, message: "Thank you! Your message has been sent." };
  } catch (err) {
    console.error("[enquiry] save failed:", err.code || err.message);
    logEvent("error", "form", `A contact form message from ${data.email} couldn't be saved`, { details: err, path: "/contact" });
    return { ok: false, message: "We couldn't send your message just now. Your details are saved – please try again in a moment, or call us." };
  }
}

export async function subscribeNewsletter(formData) {
  const DONE = { ok: true, message: "Thanks! If this address isn't on our list yet, it's been added." };
  if (str(formData, "website")) return DONE; // honeypot
  const bot = formTokenProblem(formData.get("_ft"));
  if (bot?.fake) return DONE;
  if (bot) return bot;

  const email = str(formData, "email", 190).toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    return { ok: false, message: email ? "Enter a valid email, like name@company.com." : "Please enter your email address." };
  }
  try {
    const { ip } = await requestInfo();
    for (const [key, limit, secs] of [[`newsletter:ip:${ip}`, 5, 3600], [`newsletter:email:${email}`, 3, 86400]]) {
      if (!(await hit(key, limit, secs)).ok) return { ok: false, message: "Too many sign-ups from here. Please try again later." };
    }
    // New addresses only. Someone who unsubscribed is never switched back on by a stranger typing their
    // address, and the answer is the same either way, so the form can't reveal who is on the list.
    const res = await query("INSERT IGNORE INTO subscribers (email, status) VALUES (?, 'subscribed')", [email]);
    if (res.affectedRows === 1) {
      after(async () => {
        if (await allowVisitorEmail("newsletter welcome")) await sendSubscriberEmails(email);
        else await sendSubscriberEmails(email, { welcome: false });
      });
    }
    return DONE;
  } catch (err) {
    console.error("[newsletter] save failed:", err.code || err.message);
    logEvent("error", "form", `A newsletter sign-up (${email}) couldn't be saved`, { details: err });
    return { ok: false, message: "We couldn't subscribe you just now. Please try again shortly." };
  }
}
