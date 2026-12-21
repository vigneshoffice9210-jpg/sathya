// The website chat assistant: instant answers to common questions.
// Pure functions with no server imports, so the chat widget (browser) and the live-chat API (server) share them.
//
// Bot replies are plain text. A line such as  [[Get a free quote|/contact]]  becomes a button.
// Only bot messages are parsed for buttons; visitor and team messages are always shown as plain text.

const has = (text, words) => words.some((w) => (w instanceof RegExp ? w.test(text) : text.includes(w)));

/** Words that appear in many service titles and so say nothing about which service is meant. */
const GENERIC = new Set([
  "development", "services", "service", "website", "websites", "design", "apps", "app", "marketing",
  "package", "applications", "mobile", "web", "email", "paid", "cards",
]);

/** Quick-reply buttons shown under the welcome message. */
export const QUICK_REPLIES = [
  { id: "services", label: "Our services" },
  { id: "quote", label: "Get a quote" },
  { id: "timeline", label: "How long does it take?" },
  { id: "contact", label: "Contact details" },
  { id: "human", label: "Talk to our team" },
];

/** Splits a bot message into text and buttons. Unsafe links are dropped. */
export function parseBotMessage(body) {
  const links = [];
  const text = String(body || "")
    .replace(/\[\[([^|\]]{1,60})\|([^\]\s]{1,300})\]\]/g, (_, label, href) => {
      if (/^(\/(?!\/)|https:\/\/|tel:|mailto:)/i.test(href)) links.push({ label: label.trim(), href });
      return "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, links };
}

const link = (label, href) => `[[${label}|${href}]]`;
const telHref = (phone) => `tel:${String(phone || "").replace(/[^\d+]/g, "")}`;

function contactAnswer(ctx) {
  const lines = ["You can reach us here:"];
  if (ctx.phone) lines.push(`📞 ${ctx.phone}`);
  if (ctx.email) lines.push(`✉️ ${ctx.email}`);
  if (ctx.address) lines.push(`📍 ${ctx.address}`);
  if (ctx.hours) lines.push(`🕘 ${ctx.hours}`);
  return [
    lines.join("\n"),
    ctx.phone && link("Call us", telHref(ctx.phone)),
    ctx.email && link("Email us", `mailto:${ctx.email}`),
    link("Contact page", "/contact"),
  ].filter(Boolean).join("\n");
}

/** Finds a service the visitor mentioned by name, e.g. "wordpress" → WordPress Development. */
function findService(text, categories) {
  for (const c of categories || []) {
    for (const s of c.services || []) {
      const words = s.title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERIC.has(w));
      if (words.some((w) => new RegExp(`\\b${w}`).test(text))) return s;
    }
  }
  if (/email marketing|newsletter|mailchimp/.test(text)) {
    for (const c of categories || []) for (const s of c.services || []) if (/email/i.test(s.title)) return s;
  }
  return null;
}

function findCategory(text, categories) {
  const pick = (re) => (categories || []).find((c) => re.test(c.name.toLowerCase()));
  if (has(text, [/\bapps?\b/, "android", "ios", "iphone", "mobile", "play store", "app store"])) return pick(/mobile|app/);
  if (has(text, ["seo", "marketing", "ads", "advertis", "google", "social", "facebook", "instagram", "ranking", "traffic", "leads"])) return pick(/marketing/);
  if (has(text, ["website", "web site", "site", "ecommerce", "e-commerce", "online store", "shop", "cms", "php", "logo", "brochure", "visiting card", "business card", "hosting", "domain"])) return pick(/web/);
  return null;
}

/**
 * Answers a visitor's question, or returns null when a person should answer.
 * @param input  the visitor's text, or a quick-reply id ("services", "quote", ...)
 * @param ctx    { siteName, phone, email, address, hours, categories: [{ name, href, services: [{ title, href }] }] }
 * @returns { text, handoff? } | null
 */
export function botAnswer(input, ctx = {}) {
  const raw = String(input || "").trim();
  const text = raw.toLowerCase();
  if (!text) return null;
  const name = ctx.siteName || "our team";

  if (text === "human" || has(text, [/\b(human|agent|person|someone|representative|executive|staff)\b/, "talk to", "speak to", "speak with", "call me", "call back", "callback"])) {
    return { handoff: true, text: "Sure! Leave your name and email below and someone from our team will reply right here in the chat." };
  }

  if (text === "contact" || has(text, [/\b(phone|number|contact|call|whatsapp|address|located|location|office|visit)\b/, /\bwhere are you\b/, /\byour email\b/, /\bemail (id|address)\b/])) {
    return { text: contactAnswer(ctx) };
  }

  if (has(text, [/\b(hours|timings?|open|closed|working days?|holiday)\b/])) {
    return { text: ctx.hours ? `Our working hours are ${ctx.hours} (IST). You can leave a message any time and we'll reply as soon as we're back.` : contactAnswer(ctx) };
  }

  if (text === "quote" || has(text, [/\b(price|pricing|prices|cost|costs|quote|quotation|budget|charges?|rates?|fees?|package|packages|estimate)\b/, "how much"])) {
    return {
      text: [
        "Every project is priced on its scope, so you only pay for what you need. Tell us a little about your project and we'll send a free, no-obligation quote within one business day.",
        link("Get a free quote", "/contact"),
        link("See our services", "/services"),
      ].join("\n"),
    };
  }

  if (text === "timeline" || has(text, ["how long", "how many days", "how many weeks", /\b(timeline|duration|deadline|turnaround|deliver|delivery)\b/])) {
    return {
      text: [
        "Typical timelines:",
        "• Logo, brochure or visiting cards: 3–7 days",
        "• Business website: 1–3 weeks",
        "• E-commerce or custom web application: 4–10 weeks",
        "• Mobile app: 6–12 weeks",
        "We agree on a schedule with clear milestones before we start.",
        link("Our process", "/process"),
        link("Get a free quote", "/contact"),
      ].join("\n"),
    };
  }

  const service = findService(text, ctx.categories);
  if (service) {
    return {
      text: [`Yes, we offer ${service.title}. The page below explains what's included; ask us anything here or request a free quote.`, link(service.title, service.href), link("Get a free quote", "/contact")].join("\n"),
    };
  }

  const category = findCategory(text, ctx.categories);
  if (category) {
    return {
      text: [
        `We'd love to help with ${category.name.toLowerCase()}. Here's what we do:`,
        ...(category.services || []).slice(0, 6).map((s) => `• ${s.title}`),
        link(`All ${category.name} services`, category.href),
        link("Get a free quote", "/contact"),
      ].join("\n"),
    };
  }

  if (text === "services" || has(text, [/\b(services?|what do you do|offer|offerings)\b/])) {
    return {
      text: [
        `${name} helps businesses with:`,
        ...(ctx.categories || []).map((c) => `• ${c.name}: ${(c.services || []).slice(0, 4).map((s) => s.title).join(", ")}${(c.services || []).length > 4 ? "…" : ""}`),
        ...(ctx.categories || []).map((c) => link(c.name, c.href)),
      ].join("\n"),
    };
  }

  if (has(text, [/\b(thanks|thank you|thx|great|awesome|perfect)\b/]) && text.length < 40) {
    return { text: "You're welcome! Is there anything else we can help you with?" };
  }

  if (/^(hi|hii+|hello|hey|hai|good (morning|afternoon|evening)|namaste|vanakkam)\b/.test(text) && text.length < 30) {
    return { text: "Hello! 👋 How can we help you today? You can ask about our services, prices or timelines, or talk to our team." };
  }

  return null;
}
