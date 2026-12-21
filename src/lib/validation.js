// Shared validation used by the browser (instant feedback) and the server (source of truth).

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^[\p{L}][\p{L} .'-]*$/u;
const PHONE_RE = /^\+?[\d\s()-]+$/;

export const ENQUIRY_LIMITS = { nameMax: 80, emailMax: 120, messageMin: 20, messageMax: 2000 };

export const enquiryRules = {
  name: (v) => {
    if (!v) return "Please enter your name.";
    if (v.length < 2) return "Name must be at least 2 characters.";
    if (v.length > ENQUIRY_LIMITS.nameMax) return "Name is too long.";
    if (!NAME_RE.test(v)) return "Name can only contain letters, spaces, dots, hyphens and apostrophes.";
    return "";
  },
  email: (v) => {
    if (!v) return "Please enter your email address.";
    if (v.length > ENQUIRY_LIMITS.emailMax || !EMAIL_RE.test(v)) return "Enter a valid email, like name@company.com.";
    return "";
  },
  phone: (v) => {
    if (!v) return "Please enter your phone number.";
    if (!PHONE_RE.test(v)) return "Use digits only, with optional +, spaces, brackets or dashes.";
    const digits = v.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) return "Phone number should have 10 to 15 digits.";
    return "";
  },
  service: (v) => (v ? "" : "Please choose the service you need."),
  message: (v) => {
    if (!v) return "Please tell us a little about your project.";
    if (v.length < ENQUIRY_LIMITS.messageMin)
      return `Please add a bit more detail (${ENQUIRY_LIMITS.messageMin - v.length} more characters).`;
    if (v.length > ENQUIRY_LIMITS.messageMax) return `Please keep it under ${ENQUIRY_LIMITS.messageMax} characters.`;
    return "";
  },
  consent: (v) => (v ? "" : "Please agree so we can contact you."),
};

/** Returns an object of { field: message } for every invalid field (empty object = valid). */
export function validateEnquiry(data) {
  const errors = {};
  for (const [field, rule] of Object.entries(enquiryRules)) {
    const value = typeof data[field] === "string" ? data[field].trim() : data[field];
    const msg = rule(value);
    if (msg) errors[field] = msg;
  }
  return errors;
}

export function validatePassword(pw) {
  if (!pw || pw.length < 10) return "Password must be at least 10 characters.";
  if (pw.length > 72) return "Password must be 72 characters or fewer.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must contain letters and numbers.";
  return "";
}

export function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}
