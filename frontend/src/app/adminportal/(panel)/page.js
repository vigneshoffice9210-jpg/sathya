import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import { requireAdmin } from "@backend/lib/auth";
import { query, queryOne } from "@backend/lib/db";
import { can } from "@backend/lib/permissions";
import { ACTION_LABELS } from "@backend/lib/activity";
import { fmtDateTime, initials, STATUS_LABELS, timeAgo } from "@backend/lib/format";
import { logSummary } from "@backend/lib/logs";
import { getTrackingConfig, googleConnection } from "@backend/lib/integrations";

export const metadata = { title: "Dashboard" };

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default async function Dashboard({ searchParams }) {
  const admin = await requireAdmin();
  const { denied } = await searchParams;
  const leads = can(admin, "enquiries");
  const seeAll = can(admin, "activity");

  const [counts, recent, perDay, activity, logs, tracking, google] = await Promise.all([
    queryOne(`SELECT
        (SELECT COUNT(*) FROM enquiries WHERE status = 'new') AS new_enquiries,
        (SELECT COUNT(*) FROM enquiries WHERE created_at > UTC_TIMESTAMP() - INTERVAL 30 DAY) AS month_enquiries,
        (SELECT COUNT(*) FROM enquiries) AS total_enquiries,
        (SELECT COUNT(*) FROM subscribers WHERE status = 'subscribed') AS subscribers,
        (SELECT COUNT(*) FROM form_submissions WHERE status = 'new') AS form_new,
        (SELECT COUNT(*) FROM services WHERE is_published = 1) AS services,
        (SELECT COUNT(*) FROM services WHERE meta_title IS NULL OR meta_description IS NULL OR meta_title = '' OR meta_description = '') AS services_noseo,
        (SELECT COUNT(*) FROM blog_posts WHERE status = 'published' AND published_at <= UTC_TIMESTAMP()) AS posts,
        (SELECT COUNT(*) FROM blog_posts WHERE status = 'draft') AS drafts,
        (SELECT COUNT(*) FROM blog_posts WHERE meta_title IS NULL OR meta_description IS NULL OR meta_title = '' OR meta_description = '') AS posts_noseo`),
    leads ? query("SELECT id, name, service, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 6") : [],
    leads
      ? query(`SELECT DATE(CONVERT_TZ(created_at, '+00:00', '+05:30')) AS day, COUNT(*) AS n FROM enquiries
               WHERE created_at > UTC_TIMESTAMP() - INTERVAL 14 DAY GROUP BY day`)
      : [],
    seeAll
      ? query("SELECT admin_name, action, summary, created_at FROM activity_log WHERE action <> 'login_failed' ORDER BY id DESC LIMIT 8")
      : query("SELECT admin_name, action, summary, created_at FROM activity_log WHERE admin_id = ? ORDER BY id DESC LIMIT 8", [admin.id]),
    can(admin, "logs") ? logSummary() : null,
    can(admin, "tracking") ? getTrackingConfig() : null,
    can(admin, "sitekit") ? googleConnection() : null,
  ]);

  // Last 14 days (IST), filling gaps with zero
  const istDay = (t) => new Date(t + 330 * 60000).toISOString().slice(0, 10);
  // mysql2 returns DATE values as midnight UTC (the pool uses timezone "Z")
  const byDay = new Map(perDay.map((r) => [r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10), Number(r.n)]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = istDay(Date.now() - (13 - i) * 86400000);
    return { d, n: byDay.get(d) || 0 };
  });
  const max = Math.max(1, ...days.map((x) => x.n));

  const cards = [
    leads && ["New enquiries", counts.new_enquiries, "/adminportal/enquiries?status=new", "inbox", counts.new_enquiries > 0 ? "hot" : ""],
    leads && ["Enquiries (30 days)", counts.month_enquiries, "/adminportal/enquiries", "chart", ""],
    can(admin, "forms") && ["New form submissions", counts.form_new, "/adminportal/forms", "file", counts.form_new > 0 ? "hot" : ""],
    can(admin, "subscribers") && ["Subscribers", counts.subscribers, "/adminportal/subscribers", "mail", ""],
    ["Live services", counts.services, "/adminportal/services", "layers", ""],
    can(admin, "blog") && ["Published posts", counts.posts, "/adminportal/blog?status=published", "pen", ""],
    can(admin, "blog") && ["Drafts", counts.drafts, "/adminportal/blog?status=draft", "file", ""],
  ].filter(Boolean);

  const actions = [
    can(admin, "blog") && ["Write a blog post", "/adminportal/blog/new", "pen"],
    can(admin, "content") && ["Add a service", "/adminportal/services/new", "plus"],
    leads && ["Reply to enquiries", "/adminportal/enquiries?status=new", "inbox"],
    can(admin, "forms") && ["Build a form", "/adminportal/forms", "file"],
    can(admin, "seo") && ["Edit page SEO", "/adminportal/pages", "file"],
    can(admin, "settings") && ["Change logo & menus", "/adminportal/settings", "sliders"],
    can(admin, "sitekit") && ["See Google stats", "/adminportal/site-kit", "trend"],
    ["Open team chat", "/adminportal/chat", "chat"],
  ].filter(Boolean);

  const health = [
    logs?.errors_24h > 0 && [`${logs.errors_24h} error${logs.errors_24h > 1 ? "s" : ""} on the website in the last 24 hours`, "/adminportal/logs?level=error"],
    logs?.emails_failed_7d > 0 && [`${logs.emails_failed_7d} email${logs.emails_failed_7d > 1 ? "s" : ""} couldn't be sent this week`, "/adminportal/logs?source=email&level=error"],
    tracking && !tracking.gtm && !tracking.ga4 && ["No Google Analytics or Tag Manager on the website yet", "/adminportal/tracking"],
    google && !google.account && can(admin, "google") && ["Connect Google to see search and visitor stats in Site Kit", "/adminportal/site-kit/connect"],
    counts.services_noseo > 0 && can(admin, "seo") && [`${counts.services_noseo} service${counts.services_noseo > 1 ? "s" : ""} without a meta title or description`, "/adminportal/services?status=noseo"],
    counts.posts_noseo > 0 && can(admin, "blog") && [`${counts.posts_noseo} blog post${counts.posts_noseo > 1 ? "s" : ""} without a meta title or description`, "/adminportal/blog"],
    counts.drafts > 0 && can(admin, "blog") && [`${counts.drafts} draft post${counts.drafts > 1 ? "s" : ""} waiting to be published`, "/adminportal/blog?status=draft"],
  ].filter(Boolean);

  return (
    <>
      <div className="a-head a-hello">
        <div>
          <h1>{greeting()}, {admin.name.split(" ")[0]}</h1>
          <p className="a-muted">Here&apos;s what&apos;s happening on your website today.</p>
        </div>
      </div>
      {denied && <div className="a-alert a-alert--err">Your role doesn&apos;t have access to that page. Ask an Administrator if you need it.</div>}

      <div className="a-quick">
        {actions.map(([label, href, icon]) => (
          <Link href={href} key={href} className="a-quick__item">
            <span className="a-quick__icon"><AIcon name={icon} size={18} /></span>
            {label}
          </Link>
        ))}
      </div>

      <div className="a-stats">
        {cards.map(([label, value, href, icon, tone]) => (
          <Link href={href} className={`a-stat${tone ? ` a-stat--${tone}` : ""}`} key={label}>
            <span className="a-stat__icon"><AIcon name={icon} size={20} /></span>
            <span className="a-stat__value">{Number(value || 0).toLocaleString("en-IN")}</span>
            <span className="a-stat__label">{label}</span>
          </Link>
        ))}
      </div>

      {health.length > 0 && (
        <section className="a-card a-health">
          <h2>Needs attention</h2>
          <ul>
            {health.map(([text, href]) => (
              <li key={href}><Link href={href}>{text} →</Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="a-grid2">
        {leads && (
          <section className="a-card">
            <h2>Enquiries – last 14 days</h2>
            <div className="a-bars" role="img" aria-label={`Enquiries per day, last 14 days: ${days.map((x) => x.n).join(", ")}`}>
              {days.map((x) => (
                <div className="a-bars__col" key={x.d} title={`${x.d}: ${x.n}`}>
                  <span className="a-bars__val">{x.n || ""}</span>
                  <span className="a-bars__bar" style={{ height: `${(x.n / max) * 100}%` }} />
                  <span className="a-bars__day">{x.d.slice(8)}</span>
                </div>
              ))}
            </div>
            <p className="a-muted a-small">Total enquiries received: {counts.total_enquiries}</p>
          </section>
        )}

        {leads && (
          <section className="a-card">
            <div className="a-card__head">
              <h2>Latest enquiries</h2>
              <Link href="/adminportal/enquiries">View all</Link>
            </div>
            {recent.length === 0 ? (
              <p className="a-empty">No enquiries yet. They appear here as soon as someone submits the contact form.</p>
            ) : (
              <ul className="a-list">
                {recent.map((e) => (
                  <li key={e.id}>
                    <Link href={`/adminportal/enquiries/${e.id}`}>
                      <strong>{e.name}</strong>
                      <span className="a-muted">{e.service}</span>
                    </Link>
                    <span className={`a-status a-status--${e.status}`}>{STATUS_LABELS[e.status]}</span>
                    <span className="a-muted a-small">{fmtDateTime(e.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="a-card">
          <div className="a-card__head">
            <h2>{seeAll ? "Recent team activity" : "Your recent activity"}</h2>
            {seeAll && <Link href="/adminportal/activity">Activity log</Link>}
          </div>
          {activity.length === 0 ? (
            <p className="a-empty">Nothing yet.</p>
          ) : (
            <ul className="a-feed">
              {activity.map((r, i) => (
                <li key={i}>
                  <span className="a-avatar a-avatar--sm" aria-hidden="true">{initials(r.admin_name)}</span>
                  <div>
                    <div><strong>{r.admin_name}</strong> <span className="a-muted">{(ACTION_LABELS[r.action] || r.action).toLowerCase()}</span></div>
                    {r.summary && r.summary.toLowerCase() !== (ACTION_LABELS[r.action] || "").toLowerCase() && <div className="a-small">{r.summary}</div>}
                    <div className="a-muted a-small" title={fmtDateTime(r.created_at)}>{timeAgo(r.created_at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
