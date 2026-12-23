"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { verifyTwoFactorAction } from "@backend/actions/two-factor-actions";
import { SubmitButton } from "./ActionForm";
import RecoveryCodes from "./RecoveryCodes";

/** The code box for step 2 of signing in (and for the first code after scanning the QR code). */
export default function TwoFactorForm({ next, setup, done }) {
  const [state, formAction, pending] = useActionState(verifyTwoFactorAction, null);
  const [recovery, setRecovery] = useState(false);
  const [codes, setCodes] = useState(null); // kept once received, whatever happens next
  const inputRef = useRef(null);
  const sending = useRef(false);
  const router = useRouter();

  useEffect(() => {
    sending.current = false;
    if (state?.recoveryCodes) setCodes(state.recoveryCodes);
    if (state?.expired && !codes) window.location.assign("/adminportal?expired2fa=1");
    if (state?.signedIn && !codes) router.replace(state.next || "/adminportal");
    if (state && !state.ok && !state.expired && inputRef.current) { inputRef.current.select(); inputRef.current.focus(); }
  }, [state, router, codes]);

  // Setup finished: show the recovery codes once, then continue
  const shownCodes = codes || state?.recoveryCodes;
  if (shownCodes) {
    return (
      <div className="a-2fa-done">
        <div className="a-alert a-alert--ok" role="status"><strong>Two-step sign-in is on.</strong> From now on you'll enter a code from your phone after your password.</div>
        <RecoveryCodes codes={shownCodes} />
        <a href={next || "/adminportal"} className="a-btn a-btn--primary a-btn--block">I've saved them – continue</a>
      </div>
    );
  }

  // Page reloaded after setup (codes are only ever shown once)
  if (done) {
    return (
      <div className="a-2fa-done">
        <p className="a-muted">You're signed in. Your recovery codes were shown once; you can make new ones under My account at any time.</p>
        <a href={next || "/adminportal"} className="a-btn a-btn--primary a-btn--block">Continue</a>
      </div>
    );
  }

  const onSubmit = (e) => {
    e.preventDefault();
    // One request at a time: the box sends itself at six digits, and Enter shouldn't send it again
    if (sending.current || pending) return;
    sending.current = true;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };

  return (
    <form onSubmit={onSubmit} className="a-form" noValidate>
      {state?.message && !state.ok && <div className="a-alert a-alert--err" role="alert">{state.message}</div>}
      <input type="hidden" name="next" value={next || ""} />
      <div className="a-field">
        <label htmlFor="code">{recovery ? "Recovery code" : "6-digit code"}</label>
        {recovery ? (
          <input key="rc" ref={inputRef} id="code" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false}
            placeholder="XXXX-XXXX" maxLength={12} required autoFocus className="a-2fa-input" />
        ) : (
          <input key="otp" ref={inputRef} id="code" name="code" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code"
            placeholder="123456" maxLength={7} required autoFocus className="a-2fa-input"
            onInput={(e) => {
              // Paste-friendly: keep digits only, and send as soon as six are in
              const digits = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
              e.currentTarget.value = digits;
              if (digits.length === 6 && !pending) e.currentTarget.form.requestSubmit();
            }} />
        )}
      </div>
      <SubmitButton pending={pending} pendingText="Checking…" className="a-btn a-btn--primary a-btn--block">
        {setup ? "Turn on and sign in" : "Sign in"}
      </SubmitButton>
      {!setup && (
        <button type="button" className="a-link a-2fa-switch" onClick={() => setRecovery((r) => !r)}>
          {recovery ? "Use the code from my app instead" : "Lost your phone? Use a recovery code"}
        </button>
      )}
    </form>
  );
}
