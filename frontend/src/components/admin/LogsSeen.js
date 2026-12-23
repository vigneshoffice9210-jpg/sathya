"use client";
import { useEffect } from "react";

/** Marks log entries up to `lastId` as seen, so the sidebar badge clears. */
export default function LogsSeen({ lastId }) {
  useEffect(() => {
    if (!lastId) return;
    document.cookie = `logs_seen=${lastId}; path=/adminportal; max-age=${60 * 60 * 24 * 90}; samesite=lax`;
    window.dispatchEvent(new CustomEvent("admin:errors-seen"));
  }, [lastId]);
  return null;
}
