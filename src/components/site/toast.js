"use client";
/** Show a toast from any client component. */
export const toast = (message) => window.dispatchEvent(new CustomEvent("sathya:toast", { detail: message }));
