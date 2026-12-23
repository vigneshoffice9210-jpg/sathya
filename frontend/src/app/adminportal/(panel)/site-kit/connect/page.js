import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import AIcon from "@/components/admin/AIcon";
import { Field, Status } from "@/components/admin/Fields";
import { TestGoogleButton } from "@/components/admin/SiteKitButtons";
import { saveGoogleConnectionAction } from "@backend/actions/google-actions";
import { requireAdmin } from "@backend/lib/auth";
import { googleConnection, loadIntegrations } from "@backend/lib/integrations";

export const metadata = { title: "Connect Google – Site Kit" };

export default async function ConnectGooglePage() {
  await requireAdmin({ perm: "google" });
  const [s, c] = await Promise.all([loadIntegrations(), googleConnection()]);
  const email = c.accountEmail;

  return (
    <>
      <div className="a-head">
        <Link href="/adminportal/site-kit" className="a-back">← Site Kit</Link>
        <h1>Connect Google</h1>
        <p className="a-muted">Site Kit reads your Search Console and Analytics data with a Google <em>service account</em>: a robot user that can only view reports. You set it up once.</p>
      </div>

      <div className="sk-connect">
        <ActionForm action={saveGoogleConnectionAction} submitLabel="Save connection" className="a-form">
          <section className="a-card">
            <h2 className="a-card__title"><AIcon name="lock" size={18} /> 1. Service-account key</h2>
            {email && !c.keyBroken ? (
              <p className="sk-account"><Status on>Connected</Status> <code>{email}</code></p>
            ) : c.keyBroken ? (
              <div className="a-alert a-alert--warn">The saved key can&apos;t be read any more (the server&apos;s encryption key changed). Paste the JSON key again.</div>
            ) : null}
            <div className="a-field">
              <label htmlFor="google_sa_json">{email ? "Replace the key (optional)" : "Paste the JSON key"}</label>
              <textarea id="google_sa_json" name="google_sa_json" data-clear-on-save rows={email ? 3 : 6} className="a-code" spellCheck={false} autoComplete="off"
                placeholder={email ? "Leave empty to keep the saved key" : '{\n  "type": "service_account",\n  "project_id": "…",\n  "private_key": "-----BEGIN PRIVATE KEY-----…",\n  "client_email": "site-kit@….iam.gserviceaccount.com", …\n}'} />
              <small className="a-hint">Open the downloaded .json file in Notepad and paste all of it. It&apos;s stored encrypted and never shown again.</small>
              {email && <label className="a-check"><input type="checkbox" name="google_sa_clear" /> Disconnect (remove the saved key)</label>}
            </div>
          </section>

          <section className="a-card">
            <h2 className="a-card__title"><AIcon name="search" size={18} /> 2. Search Console property</h2>
            <Field s={s} name="gsc_property" label="Property" placeholder="sc-domain:example.com  or  https://www.example.com/" maxLength={300} autoComplete="off"
              hint="Exactly as shown in the property menu at the top left of Search Console. For a Domain property, typing just example.com works." />
          </section>

          <section className="a-card">
            <h2 className="a-card__title"><AIcon name="chart" size={18} /> 3. Google Analytics property</h2>
            <Field s={s} name="ga4_property" label="Property ID (numbers)" placeholder="412345678" maxLength={20} inputMode="numeric" autoComplete="off"
              hint="Analytics → Admin → Property details → Property ID. This isn't the G-… measurement ID (that one goes in Tags & tracking)." />
          </section>

          <section className="a-card" id="psi">
            <h2 className="a-card__title"><AIcon name="bolt" size={18} /> 4. PageSpeed (optional)</h2>
            <div className="a-form__row">
              <Field s={s} name="psi_url" label="Page to test" type="url" placeholder={process.env.SITE_URL || "https://www.example.com/"} maxLength={300}
                hint="Your live home page. Empty = the site address (SITE_URL)." />
              <div className="a-field">
                <label htmlFor="psi_api_key">API key</label>
                <input id="psi_api_key" name="psi_api_key" type="password" autoComplete="new-password" maxLength={100}
                  placeholder={c.hasPsiKey ? "•••••••• saved – leave empty to keep it" : "Optional – AIza…"} />
                <small className="a-hint">Not required. Add one (Google Cloud → Credentials → API key) if tests often fail with a usage limit.</small>
                {c.hasPsiKey && <label className="a-check"><input type="checkbox" name="psi_api_key_clear" /> Remove the saved key</label>}
              </div>
            </div>
          </section>
        </ActionForm>

        <aside className="sk-guide">
          <section className="a-card">
            <h2 className="a-card__title">Check it works</h2>
            <p className="a-small a-muted">Save first, then test. Each service gets a ✓ or a plain explanation of what to fix.</p>
            <TestGoogleButton />
          </section>

          <section className="a-card">
            <h2 className="a-card__title">Step-by-step setup</h2>
            <ol className="sk-steps">
              <li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud Console</a> and create a project (any name, e.g. “Website Site Kit”).</li>
              <li>
                Turn on these APIs (open each link, click <strong>Enable</strong>):
                <ul>
                  <li><a href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" target="_blank" rel="noopener">Google Search Console API</a></li>
                  <li><a href="https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com" target="_blank" rel="noopener">Google Analytics Data API</a></li>
                  <li><a href="https://console.cloud.google.com/apis/library/pagespeedonline.googleapis.com" target="_blank" rel="noopener">PageSpeed Insights API</a> (optional)</li>
                </ul>
              </li>
              <li>Go to <a href="https://console.cloud.google.com/iam-admin/serviceaccounts" target="_blank" rel="noopener">IAM &amp; Admin → Service accounts</a> → <strong>Create service account</strong>. Give it a name and click <strong>Done</strong> (no roles needed).</li>
              <li>Open the new account → <strong>Keys</strong> → <strong>Add key</strong> → <strong>Create new key</strong> → <strong>JSON</strong>. A file downloads: paste its contents in step 1 here.</li>
              <li>
                Give the robot user read access, using its email{email ? <> (<code>{email}</code>)</> : " (client_email in the file)"}:
                <ul>
                  <li><strong>Search Console</strong> → Settings → Users and permissions → Add user → <em>Restricted</em>.</li>
                  <li><strong>Google Analytics</strong> → Admin → Property access management → <strong>+</strong> → Add users → <em>Viewer</em>.</li>
                </ul>
              </li>
              <li>Fill in steps 2 and 3, save, then click <strong>Test connection</strong>. New access can take a few minutes to work.</li>
            </ol>
            <p className="a-hint">Keep the JSON file private: anyone with it can read your reports. Delete the key in Google Cloud if it&apos;s ever leaked, then paste a new one here.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
