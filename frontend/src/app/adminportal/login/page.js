import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import { getCurrentAdmin } from "@backend/lib/auth";
import { getSettings } from "@backend/lib/data";
import { safeNext } from "@backend/lib/format";
import { DatabaseUnavailableError, DB_MESSAGES, dbProblem, query } from "@backend/lib/db";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }) {
  const { next, expired, db, expired2fa, reset2fa } = await searchParams;
  let dbIssue = null;
  try {
    if (await getCurrentAdmin()) redirect(safeNext(next));
  } catch (err) {
    if (!(err instanceof DatabaseUnavailableError)) throw err;
    dbIssue = err.kind;
  }
  // Sent here because the database was down: check whether it still is
  if (!dbIssue && db) {
    try {
      await query("SELECT 1");
    } catch (err) {
      dbIssue = dbProblem(err) || "down";
    }
  }
  const dbMessage = dbIssue ? DB_MESSAGES[dbIssue] : null;
  const brand = await getSettings(); // falls back to the defaults when the database is down

  return (
    <div className="a-login">
      <div className="a-login__card">
        <Link href="/" className="a-login__logo" aria-label="Back to website">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logo_url} alt={brand.logo_alt || brand.site_name} width={190} height={54} style={{ width: "auto", maxWidth: 190, maxHeight: 54 }} />
        </Link>
        <h1>Sign in to the admin panel</h1>
        <p className="a-muted">Manage enquiries, services, subscribers and site settings.</p>
        {dbMessage && (
          <div className="a-alert a-alert--err" role="alert">
            <strong>The admin panel can't load right now.</strong> {dbMessage} Then <Link href="/adminportal">try again</Link>.
          </div>
        )}
        {db && !dbMessage && (
          <div className="a-alert a-alert--ok" role="status">
            The database is reachable again. <Link href="/adminportal">Go to the dashboard</Link>, or sign in below.
          </div>
        )}
        {expired && !dbMessage && (
          <div className="a-alert a-alert--warn" role="status">
            You were signed out because your session ended (inactivity, a password change, or signing out from another device). Please sign in again.
          </div>
        )}
        {expired2fa && !dbMessage && (
          <div className="a-alert a-alert--warn" role="status">Your sign-in took longer than 10 minutes. Please enter your email and password again.</div>
        )}
        {reset2fa && !dbMessage && (
          <div className="a-alert a-alert--ok" role="status">Your authenticator app was removed. Sign in again to set up the app on your new phone.</div>
        )}
        <LoginForm next={next} />
        <p className="a-muted a-small" style={{ marginTop: 14 }}>After your password you'll be asked for a code from your authenticator app.</p>
        <p className="a-muted a-small" style={{ marginTop: 20 }}>
          <Link href="/">← Back to website</Link>
        </p>
      </div>
    </div>
  );
}
