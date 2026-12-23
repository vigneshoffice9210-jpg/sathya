"use client";
import { startTransition, useActionState } from "react";
import { newRecoveryCodesAction } from "@backend/actions/two-factor-actions";
import { SubmitButton } from "./ActionForm";
import RecoveryCodes from "./RecoveryCodes";

/** My account → make new recovery codes (needs a current code from the app). */
export default function NewRecoveryCodes() {
  const [state, formAction, pending] = useActionState(newRecoveryCodesAction, null);
  if (state?.ok && state.recoveryCodes) {
    return (
      <>
        <div className="a-alert a-alert--ok" role="status">{state.message}</div>
        <RecoveryCodes codes={state.recoveryCodes} />
      </>
    );
  }
  return (
    <form className="a-form" noValidate onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => formAction(fd)); }}>
      {state?.message && <div className="a-alert a-alert--err" role="alert">{state.message}</div>}
      <div className="a-field">
        <label htmlFor="rc-code">Code from your authenticator app</label>
        <input id="rc-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="123456" required />
      </div>
      <SubmitButton pending={pending} pendingText="Checking…" className="a-btn a-btn--ghost">Make new recovery codes</SubmitButton>
    </form>
  );
}
