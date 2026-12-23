import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import TwoFactorForm from "@/components/admin/TwoFactorForm";
import { cancelTwoFactorAction } from "@backend/actions/two-factor-actions";
import { getCurrentAdmin } from "@backend/lib/auth";
import { getSettings } from "@backend/lib/data";
import { safeNext } from "@backend/lib/format";
import { hasTwoFactor, justFinishedSetup, pendingSecret, readPending } from "@backend/lib/two-factor";
import { otpauthUrl } from "@backend/lib/totp";

export const metadata = { title: "Two-step sign-in" };
export const dynamic = "force-dynamic";

/** Step 2 of signing in: the authenticator code, or – the first time – setting the app up. */
export default async function VerifyPage({ searchParams }) {
  const next = safeNext((await searchParams).next);
  const signedIn = await getCurrentAdmin().catch(() => null);
  // Setup just finished in this browser: stay on this page (same layout, so the form keeps showing the recovery codes)
  const done = Boolean(signedIn) && (await justFinishedSetup(signedIn.id));
  if (signedIn && !done) redirect(next);
  const admin = done ? null : await readPending();
  if (!done && !admin) redirect("/adminportal?expired2fa=1");

  const brand = await getSettings();
  let setup = null;
  if (admin && !hasTwoFactor(admin)) {
    const secret = await pendingSecret(admin);
    const issuer = (brand.site_name || "Website").replace(/:/g, "");
    const url = otpauthUrl(secret, admin.email, `${issuer} admin`);
    const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 200, errorCorrectionLevel: "M" });
    setup = { svg, secret: secret.replace(/(.{4})/g, "$1 ").trim() };
  }

  return (
    <div className="a-login">
      <div className={`a-login__card${setup || done ? " a-login__card--wide" : ""}`}>
        <span className="a-login__logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logo_url} alt={brand.logo_alt || brand.site_name} width={190} height={54} style={{ width: "auto", maxWidth: 190, maxHeight: 54 }} />
        </span>
        {done ? (
          <h1>Two-step sign-in is on</h1>
        ) : setup ? (
          <>
            <h1>Set up two-step sign-in</h1>
            <p className="a-muted">
              The admin panel needs a code from your phone as well as your password. This takes a minute and is only needed once.
            </p>
            <ol className="a-2fa-steps">
              <li>Install an authenticator app on your phone, for example <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong> or <strong>Authy</strong>.</li>
              <li>In the app, tap <strong>+</strong> and scan this QR code:
                {/* SVG made on the server by the qrcode library from our own data */}
                <div className="a-2fa-qr" dangerouslySetInnerHTML={{ __html: setup.svg }} role="img" aria-label="QR code for your authenticator app" />
                <details className="a-2fa-manual">
                  <summary>Can't scan it? Type this key instead</summary>
                  <code>{setup.secret}</code>
                  <p className="a-muted a-small">Account: {admin.email} · Time-based</p>
                </details>
              </li>
              <li>Enter the 6-digit code the app shows:</li>
            </ol>
          </>
        ) : (
          <>
            <h1>Enter your sign-in code</h1>
            <p className="a-muted">Open your authenticator app and enter the 6-digit code for <strong>{admin.email}</strong>.</p>
          </>
        )}
        <TwoFactorForm next={next} setup={Boolean(setup) || done} done={done} />
        {done ? null : (
          <form action={cancelTwoFactorAction} className="a-2fa-cancel">
            <button type="submit" className="a-link">← Use a different account</button>
          </form>
        )}
        <p className="a-muted a-small" style={{ marginTop: 12 }}><Link href="/">Back to website</Link></p>
      </div>
    </div>
  );
}
