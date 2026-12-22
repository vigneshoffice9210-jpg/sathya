import { DB_MESSAGES, dbProblem } from "./db";
import { logEvent } from "./logs";

/**
 * Wraps a route handler (GET/POST…) so a failure always answers with JSON instead of an HTML error page:
 *   503 { error, code: "db_down" | "db_schema" } when the database is unreachable or needs migrating,
 *   500 { error, code: "server_error" } for anything else (logged in Admin → Error logs).
 */
export function apiRoute(name, handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (err) {
      const kind = err?.kind || dbProblem(err);
      if (kind) {
        console.error(`[api] ${name}: database ${kind}:`, err.cause?.code || err.code || err.message);
        if (kind === "schema") logEvent("error", "database", `${name} failed: ${err.message}`, { details: err, path: new URL(request.url).pathname });
        return Response.json({ error: DB_MESSAGES[kind], code: `db_${kind}` }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "10" } });
      }
      console.error(`[api] ${name} failed:`, err);
      logEvent("error", "server", `${name} failed: ${err?.message || err}`, { details: err, path: new URL(request.url).pathname });
      return Response.json({ error: "Something went wrong. Please try again.", code: "server_error" }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  };
}
