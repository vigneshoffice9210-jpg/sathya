import Link from "next/link";
import AdminNav from "@/components/admin/AdminNav";
import AIcon from "@/components/admin/AIcon";
import { SiteNameProvider } from "@/components/admin/SiteName";
import { logoutAction } from "@backend/actions/admin-actions";
import { requireAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { getSettings } from "@backend/lib/data";
import { can, roleLabel } from "@backend/lib/permissions";
import { initials } from "@backend/lib/format";
import { unreadTotal } from "@backend/lib/chat";
import { liveUnreadTotal, touchPresence } from "@backend/lib/livechat";
import { errorCount } from "@backend/lib/logs";
import { newSubmissionsTotal } from "@backend/lib/forms";

export default async function PanelLayout({ children }) {
  const admin = await requireAdmin();
  const [enq, chat, live, settings, , errs, formsNew] = await Promise.all([
    can(admin, "enquiries") ? queryOne("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'") : null,
    unreadTotal(admin.id).catch(() => 0),
    can(admin, "livechat") ? liveUnreadTotal() : 0,
    getSettings(),
    can(admin, "livechat") ? touchPresence(admin.id) : null,
    can(admin, "logs") ? errorCount() : 0,
    can(admin, "forms") ? newSubmissionsTotal() : 0,
  ]);

  // Only show what this person's role may use
  const item = (perm, href, label, icon, badge) => (can(admin, perm) ? [{ href, label, icon, badge }] : []);
  const groups = [
    { title: "", items: item("dashboard", "/adminportal", "Dashboard", "dashboard") },
    {
      title: "Content",
      items: [
        ...item("seo", "/adminportal/services", "Services", "layers"),
        ...item("blog", "/adminportal/blog", "Blog posts", "pen"),
        ...item("seo", "/adminportal/pages", "Pages", "file"),
        ...item("menus", "/adminportal/menus", "Menus", "menu"),
      ],
    },
    {
      title: "Leads",
      items: [
        ...item("livechat", "/adminportal/live-chat", "Website chat", "chat", "livechat"),
        ...item("enquiries", "/adminportal/enquiries", "Enquiries", "inbox", "enquiries"),
        ...item("forms", "/adminportal/forms", "Forms", "file", "forms"),
        ...item("subscribers", "/adminportal/subscribers", "Subscribers", "mail"),
      ],
    },
    {
      title: "Team",
      items: [
        ...item("chat", "/adminportal/chat", "Team chat", "users", "chat"),
        ...item("users", "/adminportal/users", "Team members", "users"),
        ...item("activity", "/adminportal/activity", "Activity log", "history"),
      ],
    },
    {
      title: "Google",
      items: [
        ...item("sitekit", "/adminportal/site-kit", "Site Kit", "trend"),
        ...item("tracking", "/adminportal/tracking", "Tags & tracking", "tag"),
      ],
    },
    {
      title: "Settings",
      items: [
        ...item("settings", "/adminportal/settings", "Site settings", "sliders"),
        ...item("logs", "/adminportal/logs", "Error logs", "alert", "errors"),
        { href: "/adminportal/account", label: "My account", icon: "user" },
      ],
    },
  ].filter((g) => g.items.length);

  return (
    <div className="a-shell">
      <aside className="a-side">
        <Link href="/adminportal" className="a-side__logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={settings.logo_url} alt={settings.logo_alt || settings.site_name} />
        </Link>
        <AdminNav groups={groups} initialBadges={{ enquiries: Number(enq?.n || 0), chat, livechat: live, errors: errs, forms: formsNew }} />
        <div className="a-side__foot">
          <a href="/" target="_blank" rel="noopener"><AIcon name="external" size={16} /> View website</a>
        </div>
      </aside>
      <div className="a-main">
        <header className="a-top">
          <a href="/" target="_blank" rel="noopener" className="a-top__site"><AIcon name="globe" size={16} /> {settings.site_name}</a>
          <div className="a-top__right">
            <Link href="/adminportal/account" className="a-me" title="My account">
              <span className="a-avatar" aria-hidden="true">{initials(admin.name)}</span>
              <span className="a-me__text">
                <strong>{admin.name}</strong>
                <span className={`a-role a-role--${admin.role}`}>{roleLabel(admin.role)}</span>
              </span>
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="a-btn a-btn--ghost a-btn--sm"><AIcon name="logout" size={16} /> Sign out</button>
            </form>
          </div>
        </header>
        <main className="a-content"><SiteNameProvider name={settings.site_name}>{children}</SiteNameProvider></main>
      </div>
    </div>
  );
}
