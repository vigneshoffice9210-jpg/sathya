import ActionForm from "@/components/admin/ActionForm";
import AIcon from "@/components/admin/AIcon";
import Tabs from "@/components/admin/Tabs";
import { Area, Field, Status, Switch } from "@/components/admin/Fields";
import { saveTrackingAction } from "@backend/actions/google-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { getTrackingConfig, loadIntegrations } from "@backend/lib/integrations";

export const metadata = { title: "Tags & tracking" };

export default async function TrackingPage() {
  const admin = await requireAdmin({ perm: "tracking" });
  const [s, live] = await Promise.all([loadIntegrations(), getTrackingConfig()]);
  const isAdmin = can(admin, "google");
  const tabs = [
    { id: "tags", label: "Google tags", icon: "tag" },
    { id: "verify", label: "Site verification", icon: "check" },
    { id: "consent", label: "Cookie banner", icon: "lock" },
    ...(isAdmin ? [{ id: "custom", label: "Custom code", icon: "code" }] : []),
  ];

  return (
    <>
      <div className="a-head">
        <h1>Tags &amp; tracking</h1>
        <p className="a-muted">Connect Google Tag Manager, Google Analytics and Google Ads, and prove you own the site to Google and Bing. Nothing to edit in the code: paste an ID and save.</p>
      </div>

      <section className="a-card a-live-status" aria-label="What's on the website now">
        <h2 className="a-card__title"><AIcon name="globe" size={18} /> On your website right now</h2>
        <div className="a-pills">
          <Status on={live.gtm}>Tag Manager {live.gtm || "– off"}</Status>
          <Status on={live.ga4}>Analytics {live.ga4 || "– off"}</Status>
          <Status on={live.gads}>Google Ads {live.gads || "– off"}</Status>
          <Status on={live.googleVerification}>Search Console verification {live.googleVerification ? "✓" : "– off"}</Status>
          <Status on={live.bingVerification}>Bing verification {live.bingVerification ? "✓" : "– off"}</Status>
          <Status on={live.consent}>Cookie banner {live.consent ? "on" : "off"}</Status>
          {(live.customHead || live.customBody) && <Status on>Custom code</Status>}
        </div>
        <p className="a-hint">Tags are added to public pages only, never to this admin panel, so your team's visits aren't counted. Check them with <a href="https://tagassistant.google.com/" target="_blank" rel="noopener">Google Tag Assistant</a>.</p>
      </section>

      <ActionForm action={saveTrackingAction} submitLabel="Save tags & tracking" className="a-form a-settings">
        <Tabs tabs={tabs}>
          {/* Google tags */}
          <div className="a-card">
            <fieldset className="a-fieldset">
              <legend>Google Tag Manager <span className="a-muted a-small">(recommended: manage every tag in one place)</span></legend>
              <Field s={s} name="gtm_id" label="Container ID" placeholder="GTM-XXXXXXX" maxLength={20} autoComplete="off"
                hint="Tag Manager → your container: the ID at the top of the page, starting with GTM-." />
            </fieldset>
            <fieldset className="a-fieldset">
              <legend>Google Analytics 4</legend>
              <Field s={s} name="ga4_id" label="Measurement ID" placeholder="G-XXXXXXXXXX" maxLength={20} autoComplete="off"
                hint="Analytics → Admin → Data streams → your website → Measurement ID. Leave empty if Analytics is set up inside Tag Manager." />
            </fieldset>
            <fieldset className="a-fieldset">
              <legend>Google Ads <span className="a-muted a-small">(optional)</span></legend>
              <div className="a-form__row">
                <Field s={s} name="gads_id" label="Google Ads tag ID" placeholder="AW-123456789" maxLength={20} autoComplete="off"
                  hint="Google Ads → Tools → Data manager → Google tag." />
                <Field s={s} name="gads_lead_label" label="Conversion label for enquiries" placeholder="AbCdEfGhIjKlMnOp" maxLength={40} autoComplete="off"
                  hint="From your “Submit lead form” conversion: the part after the / in send_to. Counted when the contact form is sent." />
              </div>
            </fieldset>
            <Switch s={s} name="track_events" label="Send website events to Google"
              hint="Sends generate_lead (contact form sent), sign_up (newsletter) and chat_start (visitor starts a chat with your team). In Analytics, mark generate_lead as a key event." />
          </div>

          {/* Verification */}
          <div className="a-card">
            <p className="a-hint">Paste the code Google or Bing gives you. Pasting the whole <code>&lt;meta …&gt;</code> tag also works, and only the code is kept.</p>
            <Field s={s} name="gsc_verification" label="Google Search Console" placeholder='<meta name="google-site-verification" content="…" />' maxLength={400} autoComplete="off"
              hint="Search Console → Add property → URL prefix → HTML tag. Save here, then click Verify in Search Console. (A Domain property is verified with a DNS record at your domain provider instead.)" />
            <Field s={s} name="bing_verification" label="Bing Webmaster Tools" placeholder='<meta name="msvalidate.01" content="…" />' maxLength={400} autoComplete="off"
              hint="Bing Webmaster Tools → Add site → HTML meta tag. Or use “Import from Google Search Console” there." />
            <p className="a-hint">After verifying, submit your sitemap: <code>/sitemap.xml</code></p>
          </div>

          {/* Consent */}
          <div className="a-card">
            <Switch s={s} name="consent_banner" label="Ask visitors for cookie consent"
              hint="Shows a small banner with Accept / Decline. Google tags use Consent Mode: until a visitor accepts, Analytics and Ads don't store cookies. Needed for visitors from the EU and UK." />
            <Area s={s} name="consent_text" label="Banner text" rows={2} maxLength={400} />
            <Field s={s} name="consent_link" label="“Learn more” link (optional)" placeholder="/privacy-policy" maxLength={300}
              hint="Your privacy or cookie policy page. Starts with / for a page on this site, or https://" />
          </div>

          {/* Custom code (administrators) */}
          {isAdmin && (
            <div className="a-card">
              <div className="a-alert a-alert--warn">Code pasted here runs on every public page. Only paste snippets from services you trust (for example Meta Pixel, Microsoft Clarity or Hotjar), and test the website after saving.</div>
              <Area s={s} name="custom_head" label="Code for the <head>" rows={6} maxLength={20000} spellCheck={false} className="a-code"
                placeholder={"<!-- e.g. Microsoft Clarity -->\n<script>…</script>"} />
              <Area s={s} name="custom_body" label="Code right after <body>" rows={4} maxLength={20000} spellCheck={false} className="a-code"
                placeholder={"<noscript>…</noscript>"} />
              <p className="a-hint">Custom code loads whatever the visitor chose in the cookie banner. If the service needs consent, set it up through Tag Manager instead.</p>
            </div>
          )}
        </Tabs>
      </ActionForm>
    </>
  );
}
