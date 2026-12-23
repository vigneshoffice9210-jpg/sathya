"use client";
import { useState, useTransition } from "react";
import { subscribeNewsletter } from "@backend/actions/site-actions";
import { EMAIL_RE } from "@backend/lib/validation";
import { toast } from "./toast";
import { track } from "./track";
import useFormToken from "./useFormToken";

export default function NewsletterForm() {
  const [msg, setMsg] = useState({ text: "", ok: false });
  const [pending, startTransition] = useTransition();
  const formToken = useFormToken({ lazy: true });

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
      const fd = new FormData(form);
      fd.set("_ft", await formToken.ensure());
      const res = await subscribeNewsletter(fd);
      setMsg({ text: res.message, ok: res.ok });
      if (res.renew) formToken.renew();
      if (res.ok) { toast("Subscribed to the newsletter ✓"); track("sign_up", { method: "newsletter" }); form.reset(); formToken.renew(); }
    });
  };

  return (
    <>
      <form className="newsletter" onSubmit={onSubmit} onFocusCapture={formToken.prime} onPointerDownCapture={formToken.prime} noValidate>
        <input className="hp" name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" />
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
