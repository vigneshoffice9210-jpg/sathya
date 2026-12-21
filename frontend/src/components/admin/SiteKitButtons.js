"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import AIcon from "./AIcon";
import { refreshSiteKitAction, runPageSpeedAction, testGoogleConnectionAction } from "@backend/actions/google-actions";

/** Re-fetches Search Console and Analytics now instead of waiting for the hourly refresh. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="a-btn a-btn--ghost a-btn--sm" disabled={pending} aria-busy={pending}
      onClick={() => start(async () => { await refreshSiteKitAction(); router.refresh(); })}>
      <AIcon name="refresh" size={16} className={pending ? "a-ico a-spin" : undefined} /> {pending ? "Refreshing…" : "Refresh data"}
    </button>
  );
}

/** Runs a PageSpeed test (takes 15–60 seconds). */
export function PageSpeedButton({ strategy, label, hasResult }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="sk-psi-run">
      <button type="button" className={`a-btn a-btn--sm ${hasResult ? "a-btn--ghost" : "a-btn--primary"}`} disabled={pending} aria-busy={pending}
        onClick={() => start(async () => {
          setError("");
          const res = await runPageSpeedAction(strategy);
          if (res?.error) setError(res.error);
          router.refresh();
        })}>
        <AIcon name="bolt" size={16} /> {pending ? "Testing… (up to a minute)" : hasResult ? `Test ${label} again` : `Test ${label} speed`}
      </button>
      {error && <p className="a-alert a-alert--err a-small" role="alert">{error}</p>}
    </div>
  );
}

/** Checks the saved Google connection, service by service. */
export function TestGoogleButton() {
  const [pending, start] = useTransition();
  const [results, setResults] = useState(null);
  return (
    <div className="sk-test">
      <button type="button" className="a-btn a-btn--ghost" disabled={pending} aria-busy={pending}
        onClick={() => start(async () => setResults(await testGoogleConnectionAction()))}>
        <AIcon name="plug" size={16} /> {pending ? "Checking…" : "Test connection"}
      </button>
      {results && (
        <ul className="sk-test__list" aria-live="polite">
          {results.map((r) => (
            <li key={r.name} className={r.ok ? "is-ok" : r.skipped ? "is-skip" : "is-bad"}>
              <AIcon name={r.ok ? "check" : r.skipped ? "x" : "alert"} size={16} />
              <div><strong>{r.name}</strong><span>{r.message}</span></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
