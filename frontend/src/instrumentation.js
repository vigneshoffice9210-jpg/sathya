// Next.js calls onRequestError for every unhandled server error (pages, API routes, server actions).
// They are saved to Admin → Error logs so problems can be seen without server access.
export async function register() {}

export async function onRequestError(err, request, context) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { logEvent } = await import("@backend/lib/logs");
    const where = { render: "Page", route: "API route", action: "Form action", middleware: "Proxy" }[context?.routeType] || "Request";
    await logEvent("error", "server", `${where} crashed: ${String(err?.message || err).slice(0, 300)}`, {
      path: `${request?.method || ""} ${request?.path || ""}`.trim(),
      details: [
        err?.digest && `Digest: ${err.digest} (shown to visitors as the error reference)`,
        context?.routePath && `Route: ${context.routePath}`,
        err?.stack || String(err),
      ].filter(Boolean).join("\n"),
    });
  } catch {
    // never let error logging cause another error
  }
}
