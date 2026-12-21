"use client";
import { useState } from "react";
import AIcon from "./AIcon";

/** Copies text to the clipboard and says so. */
export default function CopyButton({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={copy} aria-live="polite">
      <AIcon name={done ? "check" : "copy"} size={14} /> {done ? "Copied" : label}
    </button>
  );
}
