"use client";
import { useEffect } from "react";

/** Sends uncaught JavaScript errors to Admin → Error logs (at most 3 per page view). */
export default function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const seen = new Set();
    const report = (message, stack, source) => {
      const key = `${message}|${source}`;
      if (sent >= 3 || seen.has(key)) return;
      seen.add(key);
      sent++;
      const body = JSON.stringify({ message: String(message).slice(0, 300), stack: String(stack || "").slice(0, 3000), source, page: location.pathname });
      fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    };
    const onError = (e) => report(e.message, e.error?.stack, e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : "");
    const onRejection = (e) => report(e.reason?.message || String(e.reason), e.reason?.stack, "unhandled promise");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
