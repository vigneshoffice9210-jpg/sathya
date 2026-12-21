"use client";
import { useState, useTransition } from "react";
import { subscribeNewsletter } from "@backend/actions/site-actions";
import { EMAIL_RE } from "@backend/lib/validation";
import { toast } from "./toast";
import { track } from "./track";

export default function NewsletterForm() {
  const [msg, setMsg] = useState({ text: "", ok: false });
  const [pending, startTransition] = useTransition();

  const onSubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = form.email.value.trim();
    if (!email || !EMAIL_RE.test(email)) {
      setMsg({ text: email ? "Enter a valid email, like name@company.com." : "Please enter your email address.", ok: false });
      form.email.focus();
      return;
    }
    startTransition(async () => {
      const res = await subscribeNewsletter(new FormData(form));
      setMsg({ text: res.message, ok: res.ok });
      if (res.ok) { toast("Subscribed to the newsletter ✓"); track("sign_up", { method: "newsletter" }); form.reset(); }
    });
  };

  return (
    <>
      <form className="newsletter" onSubmit={onSubmit} noValidate>
        <label htmlFor="nlEmail" className="sr-only">Email address</label>
        <input
          type="email" id="nlEmail" name="email" placeholder="Your email" autoComplete="email" maxLength={190}
          onInput={(e) => { if (!msg.ok && EMAIL_RE.test(e.currentTarget.value.trim())) setMsg({ text: "", ok: false }); }}
        />
        <button type="submit" className="btn btn--primary" disabled={pending}>{pending ? "…" : "Subscribe"}</button>
      </form>
      <span className={`field__error newsletter__msg ${msg.text ? (msg.ok ? "ok" : "err") : ""}`} aria-live="polite">{msg.text}</span>
    </>
  );
}
