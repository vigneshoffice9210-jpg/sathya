"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useState, useRef } from "react";

const FormCtx = createContext({ pending: false, dirty: false });

export function SubmitButton({ children, pending, pendingText = "Saving…", className = "a-btn a-btn--primary", name, value }) {
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

/** A submit button placed anywhere inside an <ActionForm> (e.g. in a sidebar "Publish" box). */
export function FormSubmit({ children, pendingText, className, name, value }) {
  const { pending } = useContext(FormCtx);
  return <SubmitButton pending={pending} pendingText={pendingText} className={className} name={name} value={value}>{children}</SubmitButton>;
}

/** Shows "Unsaved changes" while the form has edits that haven't been saved. */
export function DirtyNote() {
  const { dirty } = useContext(FormCtx);
  return dirty ? <span className="a-dirty">Unsaved changes</span> : null;
}

/**
 * Form bound to a server action returning { ok, message }; shows the result above the fields.
 * Submits via a transition (not the `action` prop) so typed values are kept when validation fails.
 * Warns before leaving the page with unsaved edits.
 */
export default function ActionForm({
  action, children, submitLabel = "Save changes", pendingText, resetOnSuccess = false,
  className = "a-form", hideActions = false, id,
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef(null);

  useEffect(() => {
    if (state?.ok) {
      setDirty(false);
      // Never leave a typed password in the page after it has been saved
      formRef.current?.querySelectorAll('input[type="password"], [data-clear-on-save]').forEach((i) => { i.value = ""; });
    }
    if (state?.message) document.querySelector(".a-form-alert")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const onSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // Which button was used (e.g. "Save draft" vs "Publish")
    const submitter = e.nativeEvent.submitter;
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    startTransition(() => formAction(fd));
  };

  return (
    <FormCtx.Provider value={{ pending, dirty }}>
      <form
        id={id}
        onSubmit={onSubmit}
        ref={formRef}
        // Helper fields that are not saved with the form (e.g. the test-email address) opt out with data-no-dirty
        onInput={(e) => { if (!e.target.closest?.("[data-no-dirty]")) setDirty(true); }}
        className={className}
        key={resetOnSuccess && state?.ok ? state.message : "form"}
      >
        {state?.message && (
          <div className={`a-alert a-form-alert ${state.ok ? "a-alert--ok" : "a-alert--err"}`} role={state.ok ? "status" : "alert"}>
            {state.message}
          </div>
        )}
        {children}
        {!hideActions && (
          <div className="a-form__actions">
            <SubmitButton pending={pending} pendingText={pendingText}>{submitLabel}</SubmitButton>
            <DirtyNote />
          </div>
        )}
      </form>
    </FormCtx.Provider>
  );
}
