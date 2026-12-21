"use client";
import { useFormStatus } from "react-dom";

/** Submit button that asks for confirmation first, naming exactly what will happen. */
export default function ConfirmButton({ children, confirm, className = "a-btn a-btn--danger", name, value }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      className={className}
      disabled={pending}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {children}
    </button>
  );
}
