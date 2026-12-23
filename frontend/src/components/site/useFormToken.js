"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Signed "form opened at" token for bot protection (see /api/form-token and backend/lib/guard.js).
 * Send it as a hidden "_ft" field (or "ft" in a JSON body).
 *   eager (default): fetched when the form appears – for pages that are mainly a form.
 *   lazy: fetched on prime() – call it when the visitor first focuses the form (footer newsletter, chat),
 *         so ordinary page views don't make an extra request.
 * Returns { token, prime, renew, ensure }. Call renew() after a successful send.
 * ensure() resolves to a token, waiting for (or starting) the fetch if it hasn't arrived yet,
 * so a visitor is never mistaken for a bot just because the request was slow.
 */
export default function useFormToken({ lazy = false } = {}) {
  const [token, setToken] = useState("");
  const tokenRef = useRef("");
  const fetchedAt = useRef(0);
  const inFlight = useRef(null);

  const renew = useCallback(() => {
    inFlight.current = (async () => {
      try {
        const res = await fetch("/api/form-token", { cache: "no-store" });
        if (res.ok) {
          tokenRef.current = (await res.json()).token || "";
          setToken(tokenRef.current);
          fetchedAt.current = Date.now();
        }
      } catch {}
      inFlight.current = null;
    })();
    return inFlight.current;
  }, []);

  const prime = useCallback(() => {
    if (!fetchedAt.current && !inFlight.current) renew();
  }, [renew]);

  const ensure = useCallback(async () => {
    if (!tokenRef.current) await (inFlight.current || renew());
    return tokenRef.current;
  }, [renew]);

  useEffect(() => {
    if (!lazy) renew();
    // A tab left open for many hours gets a fresh token when the visitor comes back
    const onVisible = () => {
      if (!document.hidden && fetchedAt.current && Date.now() - fetchedAt.current > 6 * 3600 * 1000) renew();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [lazy, renew]);

  return { token, prime, renew, ensure };
}
