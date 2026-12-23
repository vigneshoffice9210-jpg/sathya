"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { submitEnquiry } from "@backend/actions/site-actions";
import useFormToken from "./useFormToken";
import { track } from "./track";
import { enquiryRules, ENQUIRY_LIMITS } from "@backend/lib/validation";
import { toast } from "./toast";

const DRAFT_KEY = "sathya-contact-draft";
const DRAFT_FIELDS = ["name", "email", "phone", "service", "budget", "message"];
const EMPTY = { name: "", email: "", phone: "", service: "", budget: "", message: "", consent: false, website: "" };

export default function ContactForm({ siteName = "us", serviceGroups, budgets, initialService = "" }) {
  const formToken = useFormToken();
  const [values, setValues] = useState({ ...EMPTY, service: initialService });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState(null); // { type: "success" | "error", text }
  const [pending, startTransition] = useTransition();
  const refs = useRef({});

  // Restore an unsent draft (but keep a service chosen from the link)
  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      if (draft) setValues((v) => ({ ...v, ...draft, service: initialService || draft.service || "" }));
    } catch { /* ignore */ }
  }, [initialService]);

  const saveDraft = (next) => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(DRAFT_FIELDS.map((k) => [k, next[k]]))));
    } catch { /* storage unavailable */ }
  };

  const validateField = (name, value) => {
    const rule = enquiryRules[name];
    if (!rule) return "";
    const msg = rule(typeof value === "string" ? value.trim() : value);
    setErrors((e) => ({ ...e, [name]: msg }));
    return msg;
  };

  const onChange = (e) => {
    const { name, type, checked, value } = e.target;
    const v = type === "checkbox" ? checked : value;
    const next = { ...values, [name]: v };
    setValues(next);
    saveDraft(next);
    // Clear the error as soon as the value becomes valid; selects/checkboxes validate on change
    if (errors[name] || type === "checkbox" || e.target.tagName === "SELECT") {
      setTouched((t) => ({ ...t, [name]: true }));
      validateField(name, v);
    }
  };

  const onBlur = (e) => {
    const { name, value, type, checked } = e.target;
    if (!value && !touched[name] && type !== "checkbox") return; // don't nag on an untouched empty field
    setTouched((t) => ({ ...t, [name]: true }));
    validateField(name, type === "checkbox" ? checked : value);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setStatus(null);
    const all = {};
    for (const name of Object.keys(enquiryRules)) {
      const msg = enquiryRules[name](typeof values[name] === "string" ? values[name].trim() : values[name]);
      if (msg) all[name] = msg;
    }
    setErrors(all);
    setTouched(Object.fromEntries(Object.keys(enquiryRules).map((k) => [k, true])));
    const first = Object.keys(enquiryRules).find((k) => all[k]);
    if (first) {
      refs.current[first]?.focus();
      setStatus({ type: "error", text: "Please fix the highlighted fields and try again." });
      return;
    }

    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        fd.set("_ft", await formToken.ensure());
        const res = await submitEnquiry(fd);
        if (res.renew) formToken.renew();
        if (!res.ok) {
          if (res.errors) setErrors(res.errors);
          setStatus({ type: "error", text: res.message });
          return;
        }
        const firstName = values.name.trim().split(" ")[0];
        setStatus({ type: "success", text: `Thank you, ${firstName}! Your message has been sent. We'll get back to you within one business day.` });
        toast("Message sent successfully ✓");
        formToken.renew();
        track("generate_lead", { form: "contact", service: values.service || "", budget: values.budget || "" });
        setValues({ ...EMPTY });
        setErrors({});
        setTouched({});
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      } catch {
        setStatus({ type: "error", text: "We couldn't send your message just now. Your details are saved – please try again in a moment, or call us." });
      }
    });
  };

  const fieldClass = (name) =>
    `field${errors[name] ? " invalid" : touched[name] && !errors[name] && name !== "consent" ? " valid" : ""}`;
  const a11y = (name) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": `${name}-error`,
    ref: (el) => (refs.current[name] = el),
  });

  return (
    <form className="form reveal" data-delay="150" onSubmit={onSubmit} noValidate>
      <h2 className="form__title">Request a free quote</h2>
      <div className="form__row">
        <div className={fieldClass("name")}>
          <label htmlFor="name">Full name <span aria-hidden="true">*</span></label>
          <input id="name" name="name" type="text" autoComplete="name" maxLength={ENQUIRY_LIMITS.nameMax}
            value={values.name} onChange={onChange} onBlur={onBlur} {...a11y("name")} />
          <span className="field__error" id="name-error" aria-live="polite">{errors.name}</span>
        </div>
        <div className={fieldClass("email")}>
          <label htmlFor="email">Email address <span aria-hidden="true">*</span></label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={ENQUIRY_LIMITS.emailMax}
            value={values.email} onChange={onChange} onBlur={onBlur} {...a11y("email")} />
          <span className="field__error" id="email-error" aria-live="polite">{errors.email}</span>
        </div>
      </div>
      <div className="form__row">
        <div className={fieldClass("phone")}>
          <label htmlFor="phone">Phone number <span aria-hidden="true">*</span></label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="e.g. +91 98765 43210" maxLength={30}
            value={values.phone} onChange={onChange} onBlur={onBlur} {...a11y("phone")} />
          <span className="field__error" id="phone-error" aria-live="polite">{errors.phone}</span>
        </div>
        <div className={fieldClass("service")}>
          <label htmlFor="service">Service needed <span aria-hidden="true">*</span></label>
          <select id="service" name="service" value={values.service} onChange={onChange} onBlur={onBlur} {...a11y("service")}>
            <option value="">Select a service</option>
            {serviceGroups.map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </optgroup>
            ))}
            <option value="Other">Other</option>
          </select>
          <span className="field__error" id="service-error" aria-live="polite">{errors.service}</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor="budget">Estimated budget</label>
        <select id="budget" name="budget" value={values.budget} onChange={onChange}>
          <option value="">Not sure yet</option>
          {budgets.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>
      <div className={fieldClass("message")}>
        <label htmlFor="message">Project details <span aria-hidden="true">*</span></label>
        <textarea id="message" name="message" rows={5} maxLength={ENQUIRY_LIMITS.messageMax}
          value={values.message} onChange={onChange} onBlur={onBlur} {...a11y("message")} />
        <div className="field__meta">
          <span className="field__error" id="message-error" aria-live="polite">{errors.message}</span>
          <span className="field__count">{values.message.length} / {ENQUIRY_LIMITS.messageMax}</span>
        </div>
      </div>
      {/* Honeypot: hidden from people, bots fill it in */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={values.website} onChange={onChange} />
      </div>
      <div className={`field field--check${errors.consent ? " invalid" : ""}`}>
        <label className="check">
          <input type="checkbox" id="consent" name="consent" checked={values.consent} onChange={onChange} {...a11y("consent")} />
          <span>I agree to be contacted by {siteName} about my enquiry.</span>
        </label>
        <span className="field__error" id="consent-error" aria-live="polite">{errors.consent}</span>
      </div>
      <button type="submit" className={`btn btn--primary btn--lg btn--block${pending ? " loading" : ""}`} disabled={pending}>
        <span className="btn__label">{pending ? "Sending…" : "Send Message"}</span>
        <span className="btn__spinner" aria-hidden="true" />
      </button>
      <div className={`form__status${status ? ` ${status.type}` : ""}`} role="status" aria-live="polite">{status?.text}</div>
    </form>
  );
}
