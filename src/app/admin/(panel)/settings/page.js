import ActionForm from "@/components/admin/ActionForm";
import ImageField from "@/components/admin/ImageField";
import MenuEditor from "@/components/admin/MenuEditor";
import RevisionHistory from "@/components/admin/RevisionHistory";
import Tabs from "@/components/admin/Tabs";
import { saveSettingsAction } from "../../settings-actions";
import { requireAdmin } from "@/lib/auth";
import { getCategories, getSettings } from "@/lib/data";
import { DEFAULT_PAGES } from "@/lib/defaults";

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
];

export default async function SettingsPage({ searchParams }) {
  await requireAdmin({ perm: "settings" });
  const sp = await searchParams;
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);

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
              <Field s={s} name="email" label="Email *" type="email" maxLength={190} hint="Shown on the website. Enquiry notifications go to the address set on the server." />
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
        </Tabs>
        <datalist id="all-pages">{pages.map((p) => <option key={p.href} value={p.href}>{p.label}</option>)}</datalist>
      </ActionForm>

      <div style={{ marginTop: 20 }}>
        <RevisionHistory type="settings" id={0} restored={sp.restored} restoreError={sp.restore_error} />
      </div>
    </>
  );
}
