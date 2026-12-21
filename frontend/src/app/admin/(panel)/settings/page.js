import ActionForm from "@/components/admin/ActionForm";
import ImageField from "@/components/admin/ImageField";
import MenuEditor from "@/components/admin/MenuEditor";
import RevisionHistory from "@/components/admin/RevisionHistory";
import Tabs from "@/components/admin/Tabs";
import TestEmailButton from "@/components/admin/TestEmailButton";
import { loadMailSettings, mailConfig } from "@backend/lib/mail";
import { saveSettingsAction } from "@backend/actions/settings-actions";
import { requireAdmin } from "@backend/lib/auth";
import { getCategories, getSettings } from "@backend/lib/data";
import { DEFAULT_PAGES } from "@backend/lib/defaults";

export const metadata = { title: "Site settings" };

const Field = ({ name, label, s, hint, type = "text", ...rest }) => (
  <div className="a-field">
    <label htmlFor={name}>{label}</label>
    <input id={name} name={name} type={type} defaultValue={s[name] || ""} {...rest} />
    {hint && <small className="a-hint">{hint}</small>}
  </div>
);

const Switch = ({ name, label, s, hint }) => (
  <div>
    <label className="a-switch">
      <input type="checkbox" name={name} defaultChecked={s[name] === "1"} />
      <span className="a-switch__track" aria-hidden="true" />
      <span>{label}</span>
    </label>
    {hint && <small className="a-hint a-switch__hint">{hint}</small>}
  </div>
);

const TABS = [
  { id: "general", label: "General & logo", icon: "globe" },
  { id: "contact", label: "Contact details", icon: "phone" },
  { id: "header", label: "Header & menu", icon: "menu" },
  { id: "footer", label: "Footer", icon: "layout" },
  { id: "social", label: "Social media", icon: "users" },
  { id: "stats", label: "Statistics", icon: "chart" },
  { id: "chat", label: "Live chat", icon: "chat" },
  { id: "email", label: "Email", icon: "mail" },
];

export default async function SettingsPage({ searchParams }) {
  const admin = await requireAdmin({ perm: "settings" });
  const sp = await searchParams;
  const [publicSettings, categories, mail] = await Promise.all([getSettings(), getCategories(), loadMailSettings()]);
  // Mail settings are kept out of getSettings(); the saved password is never sent to the browser
  const { smtp_pass: savedPass, ...mailFields } = mail;
  const s = { ...publicSettings, ...mailFields };
  const usingEnv = mailConfig(mail)?.source === "env";

  // Suggestions for the menu link pickers: every page on the site
  const pages = [
    ...Object.values(DEFAULT_PAGES).map((p) => ({ label: p.label, href: p.path })),
    ...categories.map((c) => ({ label: c.name, href: c.href })),
    ...categories.flatMap((c) => c.services.map((x) => ({ label: x.title, href: x.href }))),
    { label: "Sitemap", href: "/sitemap.xml" },
  ];

  return (
    <>
      <div className="a-head">
        <h1>Site settings</h1>
        <p className="a-muted">Your logo, contact details, menus, header and footer. Changes appear on every page as soon as you save.</p>
      </div>

      <ActionForm action={saveSettingsAction} submitLabel="Save all settings" className="a-form a-settings">
        <Tabs tabs={TABS}>
          {/* General */}
          <div className="a-card">
            <div className="a-form__row">
              <Field s={s} name="site_name" label="Website name" maxLength={80} hint="Used in the browser tab, footer and search results." />
              <Field s={s} name="tagline" label="Tagline" maxLength={120} hint="A short line describing what you do." />
            </div>
            <div className="a-form__row">
              <ImageField name="logo_url" fileName="logo_file" label="Logo" value={s.logo_url} previewClass="a-imgfield__preview--logo"
                hint="A PNG with a transparent background works best (about 360 × 100 px, up to 2 MB)." />
              <div>
                <Field s={s} name="logo_alt" label="Logo description (alt text)" maxLength={120} hint="Read out by screen readers and used by Google, e.g. your company name." />
                <label className="a-check">
                  <input type="checkbox" name="logo_reset" /> Go back to the original logo
                </label>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="a-card">
            <div className="a-form__row">
              <Field s={s} name="phone" label="Phone *" maxLength={40} />
              <Field s={s} name="email" label="Email *" type="email" maxLength={190} hint="Shown on the website. Where enquiry emails go is set in the Email tab." />
            </div>
            <div className="a-field">
              <label htmlFor="address">Address</label>
              <textarea id="address" name="address" rows={2} maxLength={300} defaultValue={s.address} />
            </div>
            <Field s={s} name="business_hours" label="Business hours" maxLength={120} hint="Leave empty to hide." />
          </div>

          {/* Header */}
          <div className="a-card">
            <MenuEditor name="header_menu" label="Main menu" items={s.menus.header} pages={pages} max={9}
              hint="The links across the top of every page. Pick a page from the list or type any link. Keep it to 5–7 links so it fits on laptops." />
            <fieldset className="a-fieldset">
              <legend>Header button</legend>
              <Switch s={s} name="header_cta_show" label="Show the highlighted button at the end of the menu" />
              <div className="a-form__row">
                <Field s={s} name="header_cta_label" label="Button text" maxLength={40} />
                <Field s={s} name="header_cta_href" label="Button link" maxLength={300} list="all-pages" />
              </div>
            </fieldset>
          </div>

          {/* Footer */}
          <div className="a-card">
            <div className="a-field">
              <label htmlFor="footer_about">About text</label>
              <textarea id="footer_about" name="footer_about" rows={3} maxLength={600} defaultValue={s.footer_about} />
              <small className="a-hint">Shown under the logo in the footer.</small>
            </div>
            <MenuEditor name="footer_menu" label="Footer “Company” links" items={s.menus.footer} pages={pages} max={12} />
            <MenuEditor name="footer_bottom_menu" label="Bottom bar links" items={s.menus.bottom} pages={pages} max={8}
              hint="Small links on the very last line, e.g. Sitemap or Privacy Policy." />
            <div className="a-form__row">
              <Switch s={s} name="footer_show_services" label="List all services in the footer" hint="Good for SEO: links every service page from every page." />
              <Switch s={s} name="footer_show_newsletter" label="Show the newsletter sign-up" />
            </div>
            <Field s={s} name="footer_copyright" label="Copyright line" maxLength={200} hint="{year} is replaced with the current year." />
          </div>

          {/* Social */}
          <div className="a-card">
            <p className="a-hint">Full links starting with https://. Empty links are hidden on the website.</p>
            <div className="a-form__row">
              <Field s={s} name="facebook" label="Facebook" type="url" placeholder="https://facebook.com/…" />
              <Field s={s} name="instagram" label="Instagram" type="url" placeholder="https://instagram.com/…" />
            </div>
            <div className="a-form__row">
              <Field s={s} name="linkedin" label="LinkedIn" type="url" placeholder="https://linkedin.com/company/…" />
              <Field s={s} name="twitter" label="X (Twitter)" type="url" placeholder="https://x.com/…" />
            </div>
          </div>

          {/* Stats */}
          <div className="a-card">
            <p className="a-hint">Shown as animated counters on the website. Use your real figures.</p>
            <div className="a-form__row a-form__row--3">
              <Field s={s} name="stat_years" label="Years of experience" type="number" min="0" />
              <Field s={s} name="stat_projects" label="Projects delivered" type="number" min="0" />
              <Field s={s} name="stat_clients" label="Happy clients" type="number" min="0" />
            </div>
            <div className="a-form__row a-form__row--3">
              <Field s={s} name="stat_team" label="Team members" type="number" min="0" />
              <Field s={s} name="stat_retention" label="Client retention (%)" type="number" min="0" max="100" />
            </div>
          </div>

          {/* Live chat */}
          <div className="a-card">
            <Switch s={s} name="chat_enabled" label="Show the chat button on the website"
              hint="A round chat button in the bottom-right corner of every page. Visitors' messages arrive in Website chat." />
            <Field s={s} name="chat_title" label="Chat window title" maxLength={60} />
            <div className="a-field">
              <label htmlFor="chat_welcome">Welcome message</label>
              <textarea id="chat_welcome" name="chat_welcome" rows={3} maxLength={400} defaultValue={s.chat_welcome} />
              <small className="a-hint">The first thing visitors see when they open the chat. Quick-reply buttons (services, quote, timelines, contact, talk to the team) appear under it.</small>
            </div>
            <div className="a-field">
              <label htmlFor="chat_offline">Message when no one from the team is online</label>
              <textarea id="chat_offline" name="chat_offline" rows={2} maxLength={400} defaultValue={s.chat_offline} />
              <small className="a-hint">Your team counts as online while an Administrator or Editor has the admin panel open. The visitor's email address is added after this message.</small>
            </div>
          </div>
          {/* Email */}
          <div className="a-card">
            <Switch s={s} name="mail_enabled" label="Send emails from the website"
              hint="Notifies your team about new enquiries and chats, can thank customers automatically, and emails visitors your chat replies when they've left the site. Every email sent (or failed) is listed in Error logs." />
            {usingEnv && <div className="a-alert a-alert--warn">Emails currently use the SMTP settings in the server's backend/.env file. Fill in this form and switch it on to manage email here instead.</div>}

            <fieldset className="a-fieldset">
              <legend>Email server (SMTP)</legend>
              <div className="a-form__row a-form__row--3">
                <Field s={s} name="smtp_host" label="SMTP server" maxLength={190} placeholder="smtp.gmail.com" autoComplete="off" />
                <Field s={s} name="smtp_port" label="Port" type="number" min="1" max="65535" />
                <div className="a-field">
                  <label htmlFor="smtp_secure">Security</label>
                  <select id="smtp_secure" name="smtp_secure" defaultValue={s.smtp_secure || "starttls"}>
                    <option value="starttls">STARTTLS (usually port 587)</option>
                    <option value="ssl">SSL/TLS (usually port 465)</option>
                    <option value="none">None (not recommended)</option>
                  </select>
                </div>
              </div>
              <div className="a-form__row">
                <Field s={s} name="smtp_user" label="Username" maxLength={190} autoComplete="off" hint="Usually your full email address." />
                <div className="a-field">
                  <label htmlFor="smtp_pass">Password</label>
                  <input id="smtp_pass" name="smtp_pass" type="password" maxLength={300} autoComplete="new-password"
                    placeholder={savedPass ? "•••••••• saved – leave empty to keep it" : "App password or SMTP password"} />
                  <small className="a-hint">Stored encrypted and never shown again.{savedPass && " "}</small>
                  {savedPass && <label className="a-check"><input type="checkbox" name="smtp_pass_clear" /> Remove the saved password</label>}
                </div>
              </div>
              <div className="a-form__row">
                <Field s={s} name="mail_from" label="Send emails from" type="email" maxLength={190} placeholder="no-reply@yourdomain.com"
                  hint="Use an address that belongs to the SMTP account, or emails may be rejected." />
                <Field s={s} name="mail_from_name" label="Sender name" maxLength={80} />
              </div>
              <details className="a-help">
                <summary>Settings for common providers</summary>
                <ul>
                  <li><strong>Gmail / Google Workspace:</strong> smtp.gmail.com · 587 · STARTTLS · use an <em>app password</em> (Google Account → Security → 2-Step Verification → App passwords).</li>
                  <li><strong>Outlook / Microsoft 365:</strong> smtp.office365.com · 587 · STARTTLS.</li>
                  <li><strong>Zoho Mail:</strong> smtp.zoho.in (or smtp.zoho.com) · 465 · SSL.</li>
                  <li><strong>Hostinger:</strong> smtp.hostinger.com · 465 · SSL. <strong>GoDaddy:</strong> smtpout.secureserver.net · 465 · SSL.</li>
                  <li><strong>cPanel hosting:</strong> mail.yourdomain.com · 465 · SSL, with the mailbox's full address and password.</li>
                </ul>
              </details>
            </fieldset>

            <fieldset className="a-fieldset">
              <legend>Who gets notified</legend>
              <Field s={s} name="notify_to" label="Team email addresses" maxLength={500} placeholder="sales@yourdomain.com, owner@yourdomain.com"
                hint="Up to 5, separated by commas. Receives new chats and enquiries. Leave empty to use the contact email." />
            </fieldset>

            <fieldset className="a-fieldset">
              <legend>Contact form emails</legend>
              <div className="a-form__row">
                <Switch s={s} name="form_notify" label="Email the team about each new enquiry" hint="Includes all the details. Reply to the email to answer the customer directly." />
                <Field s={s} name="form_notify_to" label="Send enquiries to (optional)" maxLength={500} placeholder="sales@yourdomain.com"
                  hint="Up to 5 addresses. Leave empty to use the team addresses above." />
              </div>
              <Switch s={s} name="form_autoreply" label="Send the customer a thank-you email"
                hint="Sent straight after they submit the contact form, so they know the message arrived." />
              <Field s={s} name="form_autoreply_subject" label="Thank-you email subject" maxLength={200} />
              <div className="a-field">
                <label htmlFor="form_autoreply_message">Thank-you email message</label>
                <textarea id="form_autoreply_message" name="form_autoreply_message" rows={7} maxLength={3000} defaultValue={s.form_autoreply_message} />
                <small className="a-hint">You can use <code>{"{first_name}"}</code>, <code>{"{name}"}</code>, <code>{"{service}"}</code>, <code>{"{site}"}</code>, <code>{"{phone}"}</code> and <code>{"{email}"}</code>. They're replaced with the customer's details and your contact details.</small>
              </div>
            </fieldset>

            <fieldset className="a-fieldset">
              <legend>Newsletter emails</legend>
              <div className="a-form__row">
                <Switch s={s} name="newsletter_notify" label="Email the team when someone subscribes" />
                <Switch s={s} name="newsletter_welcome" label="Send new subscribers a welcome email" />
              </div>
            </fieldset>

            <fieldset className="a-fieldset">
              <legend>Website chat emails</legend>
              <div className="a-form__row">
                <Switch s={s} name="chat_notify_new" label="Email the team when a visitor starts a chat" />
                <Switch s={s} name="chat_notify_messages" label="Email the team when a visitor writes and no one is online" hint="At most one email per chat every 10 minutes." />
              </div>
              <div className="a-form__row">
                <Switch s={s} name="chat_email_replies" label="Email visitors your reply if they've left the website" hint="So no answer is missed. At most one email per chat every 10 minutes; they can reply by email." />
                <Switch s={s} name="chat_transcript" label="Email visitors a copy of the chat when you close it" />
              </div>
            </fieldset>

            <TestEmailButton defaultTo={admin.email} />
            <p className="a-hint">Emails not arriving? <a href="/admin/logs?source=email">See the email log</a> for the exact reason each one failed.</p>
          </div>
        </Tabs>
        <datalist id="all-pages">{pages.map((p) => <option key={p.href} value={p.href}>{p.label}</option>)}</datalist>
      </ActionForm>

      <div style={{ marginTop: 20 }}>
        <RevisionHistory type="settings" id={0} restored={sp.restored} restoreError={sp.restore_error} />
      </div>
    </>
  );
}
