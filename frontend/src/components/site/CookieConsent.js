"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "cookie_consent";

/** Cookie banner for Google Consent Mode v2: tags stay in "denied" mode until the visitor accepts. */
export default function CookieConsent({ text, link }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let saved = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    if (!saved) setShow(true);
    const reopen = () => setShow(true);
    window.addEventListener("cookie-settings", reopen);
    return () => window.removeEventListener("cookie-settings", reopen);
  }, []);

  const choose = (granted) => {
    const v = granted ? "granted" : "denied";
    try { localStorage.setItem(KEY, v); } catch {}
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    }
    setShow(false);
  };

  if (!show) return null;
  return (
    <div className="cookie-bar" role="dialog" aria-live="polite" aria-label="Cookie preferences">
      <p>
        {text}{" "}
        {link && (link.startsWith("/") ? <Link href={link}>Learn more</Link> : <a href={link} target="_blank" rel="noopener">Learn more</a>)}
      </p>
      <div className="cookie-bar__btns">
        <button type="button" className="cookie-bar__btn cookie-bar__btn--ghost" onClick={() => choose(false)}>Decline</button>
        <button type="button" className="cookie-bar__btn" onClick={() => choose(true)}>Accept</button>
      </div>
    </div>
  );
}
