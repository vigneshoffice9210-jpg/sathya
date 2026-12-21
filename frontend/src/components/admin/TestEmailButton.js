"use client";
import { useState, useTransition } from "react";
import { sendTestEmailAction } from "@backend/actions/settings-actions";
import AIcon from "./AIcon";

/** Sends a test email using the saved settings. The address field has no name, so it isn't saved with the form. */
export default function TestEmailButton({ defaultTo }) {
  const [to, setTo] = useState(defaultTo || "");
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();
  const send = () => start(async () => { setResult(null); setResult(await sendTestEmailAction(to)); });
  return (
    <div className="a-testmail" data-no-dirty="">
      <label htmlFor="test-email-to">Send a test email to</label>
      <div className="a-testmail__row">
        <input id="test-email-to" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@company.com"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send(); } }} />
        <button type="button" className="a-btn a-btn--ghost" onClick={send} disabled={pending || !to.trim()}>
          <AIcon name="send" size={16} /> {pending ? "Sending…" : "Send test email"}
        </button>
      </div>
      <small className="a-hint">Uses the saved settings, so save first after making changes.</small>
      {result && <div className={`a-alert ${result.ok ? "a-alert--ok" : "a-alert--err"}`} role="status">{result.message}</div>}
    </div>
  );
}
