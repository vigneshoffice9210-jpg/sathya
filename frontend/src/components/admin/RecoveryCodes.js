"use client";
import { useState } from "react";

/** Recovery codes, shown once: copy or download them. */
export default function RecoveryCodes({ codes }) {
  const [copied, setCopied] = useState(false);
  // Built on click (not render): the page is also rendered on the server, where there is no location
  const text = () => `Admin recovery codes for ${location.host}\nEach code works once, if you lose your phone.\n\n${codes.join("\n")}\n`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text()], { type: "text/plain" }));
    a.download = "admin-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="a-2fa-codes">
      <p><strong>Save your recovery codes.</strong> If you lose your phone, each code lets you sign in once. They won't be shown again.</p>
      <ul>{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
      <div className="a-2fa-codes__actions">
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={copy}>{copied ? "Copied ✓" : "Copy"}</button>
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={download}>Download .txt</button>
      </div>
    </div>
  );
}
