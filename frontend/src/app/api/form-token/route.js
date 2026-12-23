import { formToken } from "@backend/lib/guard";

export const dynamic = "force-dynamic";

// GET /api/form-token → a signed "form opened at" time. Public forms send it back; the server rejects
// forms sent within a few seconds of opening (bots) and tokens that were forged or are over a day old.
export function GET() {
  return Response.json({ token: formToken() }, { headers: { "Cache-Control": "no-store" } });
}
