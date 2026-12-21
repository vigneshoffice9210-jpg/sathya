"use client";
import { startTransition, useActionState, useState } from "react";
import { loginAction } from "@backend/actions/admin-actions";
import { SubmitButton } from "./ActionForm";

export default function LoginForm({ next }) {
  const [state, formAction, pending] = useActionState(loginAction, null);
  const [show, setShow] = useState(false);
  const onSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };
  return (
    <form onSubmit={onSubmit} className="a-form" noValidate>
      {state?.message && <div className="a-alert a-alert--err" role="alert">{state.message}</div>}
      <input type="hidden" name="next" value={next || ""} />
      <div className="a-field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </div>
      <div className="a-field">
        <label htmlFor="password">Password</label>
        <div className="a-pw">
          <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required />
          <button type="button" className="a-pw__toggle" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </div>
      <SubmitButton pending={pending} pendingText="Signing in…" className="a-btn a-btn--primary a-btn--block">Sign in</SubmitButton>
    </form>
  );
}
