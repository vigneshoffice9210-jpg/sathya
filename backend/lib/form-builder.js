// Form builder: field types, form templates, and validation.
// Plain JavaScript with no server imports, so the SAME rules run in the visitor's browser (instant feedback)
// and again on the server (the source of truth: a browser can always be bypassed).

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LIMITS = {
  fields: 40,
  options: 50,
  label: 120,
  help: 300,
  placeholder: 120,
  option: 100,
  text: 500, //        max length of a one-line answer
  textarea: 5000, //   max length of a long answer
  name: 120,
  title: 160,
  description: 600,
};

/** Field types offered in the builder. `input: false` = content only (no answer). */
export const FIELD_TYPES = {
  text: { label: "Short text", icon: "pen", hint: "Names, company, subject…" },
  email: { label: "Email", icon: "mail", hint: "Checked to be a real email format" },
  tel: { label: "Phone", icon: "phone", hint: "7–15 digits, + ( ) - allowed" },
  textarea: { label: "Long text", icon: "file", hint: "Messages, project details" },
  number: { label: "Number", icon: "hash", hint: "With optional min / max" },
  select: { label: "Dropdown", icon: "down", hint: "Pick one from a list" },
  radio: { label: "Single choice", icon: "check", hint: "Pick one, all options visible" },
  checkboxes: { label: "Multiple choice", icon: "layers", hint: "Tick any number" },
  checkbox: { label: "Agree box", icon: "lock", hint: "One tick box, e.g. terms or consent" },
  date: { label: "Date", icon: "history", hint: "Any, future-only or past-only" },
  url: { label: "Website link", icon: "globe", hint: "Must start with http(s)://" },
  heading: { label: "Section heading", icon: "layout", hint: "Text only, splits a long form", input: false },
  paragraph: { label: "Paragraph", icon: "file", hint: "Text only, instructions or notes", input: false },
};
export const isInput = (f) => FIELD_TYPES[f?.type]?.input !== false;
export const hasOptions = (type) => ["select", "radio", "checkboxes"].includes(type);
export const hasLength = (type) => ["text", "textarea"].includes(type);

/** Allowed-character rules for short text (no custom regex, so nobody can type a pattern that hangs the server). */
export const PATTERNS = {
  "": { label: "Anything", test: () => true },
  letters: { label: "Letters only (names)", re: /^[\p{L}][\p{L}\s.'-]*$/u, message: "Use letters only." },
  digits: { label: "Numbers only", re: /^\d+$/, message: "Use numbers only." },
  alnum: { label: "Letters and numbers", re: /^[\p{L}\d\s-]+$/u, message: "Use letters and numbers only." },
  pincode: { label: "Indian PIN code (6 digits)", re: /^[1-9]\d{5}$/, message: "Enter a 6-digit PIN code." },
  gstin: { label: "GSTIN", re: /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i, message: "Enter a valid 15-character GSTIN." },
};

export const PHONE_MODES = {
  any: { label: "Any country (7–15 digits)" },
  in: { label: "Indian mobile (10 digits, starts 6–9)" },
};

export const DATE_RULES = { any: "Any date", future: "Today or later", past: "Today or earlier" };

export const DEFAULT_SETTINGS = {
  submit_label: "Submit",
  success_message: "Thank you! We've received your details and will get back to you soon.",
  redirect_url: "",
  notify: "1",
  notify_to: "",
  notify_subject: "New {form} submission",
  autoreply: "0",
  autoreply_subject: "Thanks for contacting {site}",
  autoreply_message: "Hi {first_name},\n\nThank you for filling in our {form} form. We've received your details and will reply within one business day.\n\nBest regards,\n{site}",
  max_per_hour: "5",
};

/** Turns a label into a field key: "Full name" → "full_name". */
export function keyFromLabel(label, taken = new Set()) {
  let base = String(label || "field").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32) || "field";
  if (!/^[a-z]/.test(base)) base = `f_${base}`.slice(0, 32);
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}_${i}`;
  return key;
}

export function slugify(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** A new field of the given type with sensible defaults. */
export function newField(type, taken = new Set()) {
  const label = { text: "Your name", email: "Email address", tel: "Phone number", textarea: "Message", number: "Quantity", select: "Choose one", radio: "Choose one", checkboxes: "Choose any", checkbox: "I agree to be contacted about my request.", date: "Preferred date", url: "Website", heading: "Section title", paragraph: "Add some helpful text here." }[type] || "Question";
  const f = { key: keyFromLabel(type === "checkbox" ? "consent" : label, taken), type, label, required: isInput({ type }) && type !== "url", help: "", placeholder: "", width: "full" };
  if (hasOptions(type)) f.options = ["Option 1", "Option 2", "Option 3"];
  if (type === "textarea") Object.assign(f, { minLength: 10, maxLength: 2000, rows: 5 });
  if (type === "text") Object.assign(f, { minLength: 2, maxLength: 100, pattern: "" });
  if (type === "tel") f.phone = "any";
  if (type === "date") f.dateRule = "any";
  if (type === "number") Object.assign(f, { min: "", max: "", integer: true });
  if (type === "checkboxes") Object.assign(f, { minLength: "", maxLength: "" });
  return f;
}

/* ---------------- Templates for "New form" ---------------- */

const tpl = (...fields) => {
  const taken = new Set();
  return fields.map(([type, over]) => {
    const f = { ...newField(type, taken), ...over };
    if (over?.label && !over.key) f.key = keyFromLabel(over.label, taken);
    taken.add(f.key);
    return f;
  });
};

export const TEMPLATES = {
  blank: { name: "Blank form", description: "Start from scratch.", fields: () => tpl(["text", { label: "Your name", pattern: "letters" }], ["email", {}]) },
  contact: {
    name: "Contact us", description: "Name, email, phone and a message.",
    fields: () => tpl(
      ["text", { label: "Full name", pattern: "letters", width: "half" }],
      ["email", { width: "half" }],
      ["tel", { width: "half", required: false }],
      ["text", { label: "Subject", required: false, width: "half" }],
      ["textarea", { label: "Message" }],
      ["checkbox", {}],
    ),
  },
  quote: {
    name: "Quote request", description: "Service, budget, timeline and project details.",
    fields: () => tpl(
      ["text", { label: "Full name", pattern: "letters", width: "half" }],
      ["email", { label: "Work email", width: "half" }],
      ["tel", { label: "Phone", phone: "in", width: "half" }],
      ["text", { label: "Company", required: false, width: "half" }],
      ["select", { label: "Service needed", options: ["Website", "E-commerce store", "Mobile app", "SEO & marketing", "Other"] }],
      ["radio", { label: "Budget", options: ["Under ₹50,000", "₹50,000 – ₹2,00,000", "Above ₹2,00,000", "Not sure yet"] }],
      ["date", { label: "Ideal start date", dateRule: "future", required: false }],
      ["textarea", { label: "Tell us about your project", minLength: 20 }],
      ["checkbox", {}],
    ),
  },
  callback: {
    name: "Request a callback", description: "A short form: name, phone and best time.",
    fields: () => tpl(
      ["text", { label: "Your name", pattern: "letters" }],
      ["tel", { label: "Mobile number", phone: "in" }],
      ["select", { label: "Best time to call", options: ["Morning (9–12)", "Afternoon (12–4)", "Evening (4–7)"] }],
    ),
  },
  career: {
    name: "Job application", description: "Position, experience, portfolio link and a cover note.",
    fields: () => tpl(
      ["text", { label: "Full name", pattern: "letters", width: "half" }],
      ["email", { width: "half" }],
      ["tel", { phone: "in", width: "half" }],
      ["select", { label: "Position", options: ["Web developer", "Mobile developer", "UI/UX designer", "SEO executive", "Other"], width: "half" }],
      ["number", { label: "Years of experience", min: "0", max: "40", width: "half" }],
      ["url", { label: "Portfolio or LinkedIn", required: true, width: "half" }],
      ["textarea", { label: "Why would you like to join us?", minLength: 30 }],
    ),
  },
  feedback: {
    name: "Feedback", description: "Rating, what went well and suggestions.",
    fields: () => tpl(
      ["radio", { label: "How happy are you with our work?", options: ["Very happy", "Happy", "Okay", "Not happy"] }],
      ["checkboxes", { label: "What did you like?", options: ["Quality", "Communication", "Speed", "Price", "Support"], required: false }],
      ["textarea", { label: "Anything we could do better?", required: false, minLength: "" }],
      ["email", { label: "Email (if you'd like a reply)", required: false }],
    ),
  },
};

/* ---------------- Checking a form definition (admin save) ---------------- */

const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const numOrEmpty = (v) => (v === "" || v == null || Number.isNaN(Number(v)) ? "" : String(Number(v)));

/** Cleans a field list from the builder. Returns { fields, errors }. */
export function normalizeFields(input) {
  const errors = [];
  const list = Array.isArray(input) ? input.slice(0, LIMITS.fields) : [];
  if (Array.isArray(input) && input.length > LIMITS.fields) errors.push(`A form can have at most ${LIMITS.fields} fields.`);
  const taken = new Set();
  const fields = [];
  for (const [i, raw] of list.entries()) {
    const type = FIELD_TYPES[raw?.type] ? raw.type : null;
    if (!type) { errors.push(`Field ${i + 1} has an unknown type.`); continue; }
    const label = clip(raw.label, type === "paragraph" ? 1000 : LIMITS.label);
    const name = label || `Field ${i + 1}`;
    if (!label) errors.push(`Field ${i + 1}: enter a ${isInput({ type }) ? "label (the question)" : "text"}.`);
    let key = clip(raw.key, 40).toLowerCase();
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key) || taken.has(key)) key = keyFromLabel(label, taken);
    taken.add(key);
    const f = { key, type, label };
    if (isInput({ type })) {
      f.required = Boolean(raw.required);
      f.help = clip(raw.help, LIMITS.help);
      f.width = raw.width === "half" ? "half" : "full";
      if (!["select", "radio", "checkboxes", "checkbox", "date"].includes(type)) f.placeholder = clip(raw.placeholder, LIMITS.placeholder);
    }
    if (hasOptions(type)) {
      const opts = [...new Set((Array.isArray(raw.options) ? raw.options : []).map((o) => clip(o, LIMITS.option)).filter(Boolean))].slice(0, LIMITS.options);
      if (opts.length < (type === "checkboxes" ? 1 : 2)) errors.push(`“${name}”: add at least ${type === "checkboxes" ? "one option" : "two options"}.`);
      f.options = opts;
    }
    if (hasLength(type) || type === "checkboxes") {
      const max = type === "checkboxes" ? (f.options?.length || 1) : type === "textarea" ? LIMITS.textarea : LIMITS.text;
      f.minLength = numOrEmpty(raw.minLength);
      f.maxLength = numOrEmpty(raw.maxLength);
      for (const k of ["minLength", "maxLength"]) if (f[k] !== "") f[k] = String(Math.min(max, Math.max(type === "checkboxes" ? 1 : 0, Math.round(Number(f[k])))));
      if (f.minLength !== "" && f.maxLength !== "" && Number(f.minLength) > Number(f.maxLength)) errors.push(`“${name}”: the minimum is bigger than the maximum.`);
    }
    if (type === "text") f.pattern = PATTERNS[raw.pattern] ? raw.pattern : "";
    if (type === "textarea") f.rows = String(Math.min(15, Math.max(2, Number(raw.rows) || 5)));
    if (type === "tel") f.phone = PHONE_MODES[raw.phone] ? raw.phone : "any";
    if (type === "date") f.dateRule = DATE_RULES[raw.dateRule] ? raw.dateRule : "any";
    if (type === "number") {
      f.min = numOrEmpty(raw.min);
      f.max = numOrEmpty(raw.max);
      f.integer = Boolean(raw.integer);
      if (f.min !== "" && f.max !== "" && Number(f.min) > Number(f.max)) errors.push(`“${name}”: the minimum is bigger than the maximum.`);
    }
    fields.push(f);
  }
  if (!fields.some(isInput)) errors.push("Add at least one question (a field visitors fill in).");
  return { fields, errors };
}

/* ---------------- Checking an answer (browser + server) ---------------- */

const todayIso = () => {
  const d = new Date(Date.now() + 330 * 60000); // India time
  return d.toISOString().slice(0, 10);
};

/** Error message for one field, or "" when the value is fine. `value` is a string, or an array for checkboxes. */
export function validateField(f, value) {
  if (!isInput(f)) return "";
  const label = f.label.replace(/[.:?*\s]+$/, "");
  if (f.type === "checkbox") return f.required && !value ? "Please tick this box to continue." : "";
  if (f.type === "checkboxes") {
    // Each choice counts once, so sending one option three times can't meet "choose at least 3"
    const picked = Array.isArray(value) ? [...new Set(value)] : [];
    if (picked.some((v) => !f.options.includes(v))) return "Please choose from the options shown.";
    if (f.required && picked.length === 0) return "Please choose at least one option.";
    if (picked.length && f.minLength !== "" && f.minLength != null && picked.length < Number(f.minLength)) return `Please choose at least ${f.minLength}.`;
    if (f.maxLength !== "" && f.maxLength != null && picked.length > Number(f.maxLength)) return `Please choose no more than ${f.maxLength}.`;
    return "";
  }
  const v = String(value ?? "").trim();
  if (!v) return f.required ? (f.type === "date" ? "Please choose a date." : hasOptions(f.type) ? "Please choose an option." : `Please fill in “${label}”.`) : "";

  switch (f.type) {
    case "email":
      if (v.length > 190 || !EMAIL_RE.test(v)) return "Enter a valid email address, like name@company.com.";
      return "";
    case "tel": {
      const digits = v.replace(/\D/g, "");
      if (!/^\+?[\d\s()-]+$/.test(v)) return "Use digits only (spaces, +, ( ) and - are fine).";
      if (f.phone === "in") {
        const local = digits.replace(/^(91|0)(?=\d{10}$)/, "");
        return /^[6-9]\d{9}$/.test(local) ? "" : "Enter a valid 10-digit mobile number, e.g. 98765 43210.";
      }
      return digits.length >= 7 && digits.length <= 15 ? "" : "Enter a valid phone number (7 to 15 digits).";
    }
    case "url":
      if (v.length > 300 || !/^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i.test(v)) return "Enter a full link starting with https://";
      return "";
    case "number": {
      if (v.length > 20 || !/^-?\d+(\.\d+)?$/.test(v)) return "Enter a number.";
      const n = Number(v);
      if (!Number.isFinite(n)) return "Enter a number.";
      if (f.integer && !Number.isInteger(n)) return "Enter a whole number.";
      if (f.min !== "" && f.min != null && n < Number(f.min)) return `Enter ${f.min} or more.`;
      if (f.max !== "" && f.max != null && n > Number(f.max)) return `Enter ${f.max} or less.`;
      return "";
    }
    case "date": {
      // Round-trip check: JavaScript quietly turns 2026-02-31 into 3 March, so compare the result with the input
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null;
      if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== v) return "Choose a valid date.";
      const y = Number(v.slice(0, 4));
      if (y < 1900 || y > 2100) return "Choose a valid date.";
      if (f.dateRule === "future" && v < todayIso()) return "Choose today or a later date.";
      if (f.dateRule === "past" && v > todayIso()) return "Choose today or an earlier date.";
      return "";
    }
    case "select":
    case "radio":
      return f.options.includes(v) ? "" : "Please choose from the options shown.";
    case "text":
    case "textarea": {
      const max = Number(f.maxLength) || (f.type === "textarea" ? LIMITS.textarea : LIMITS.text);
      if (f.minLength !== "" && f.minLength != null && v.length < Number(f.minLength)) return `Please write at least ${f.minLength} characters (${v.length} so far).`;
      if (v.length > max) return `Please keep it under ${max} characters.`;
      const p = PATTERNS[f.pattern || ""];
      if (f.type === "text" && p?.re && !p.re.test(v)) return p.message;
      return "";
    }
    default:
      return "";
  }
}

/** Reads the answers from an object (browser state) or FormData-like getter. */
export function readValues(fields, get, getAll) {
  const values = {};
  for (const f of fields.filter(isInput)) {
    if (f.type === "checkboxes") values[f.key] = [...new Set(getAll(f.key).map((v) => String(v).trim()).filter(Boolean))].slice(0, 50);
    else if (f.type === "checkbox") values[f.key] = get(f.key) === "on" || get(f.key) === true || get(f.key) === "1";
    else values[f.key] = String(get(f.key) ?? "").trim().slice(0, f.type === "textarea" ? LIMITS.textarea : LIMITS.text);
  }
  return values;
}

/** Validates every answer. Returns { errors: { key: message }, ok }. */
export function validateSubmission(fields, values) {
  const errors = {};
  for (const f of fields) {
    const msg = validateField(f, values[f.key]);
    if (msg) errors[f.key] = msg;
  }
  return { errors, ok: Object.keys(errors).length === 0 };
}

/** Text shown for an answer in emails, the admin and CSV files. */
export function displayValue(f, value) {
  if (f.type === "checkbox") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value ?? "");
}

/** Replaces {placeholders} in email texts. vars: { form, site, name, first_name, email, ...answers by key } */
export function fillTemplate(text, vars) {
  return String(text || "").replace(/\{([a-z][a-z0-9_]*)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : ""));
}
