import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import ConfirmButton from "@/components/admin/ConfirmButton";
import LogsSeen from "@/components/admin/LogsSeen";
import { clearLogsAction } from "@backend/actions/logs-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { KEEP_DAYS, LOG_LEVELS, LOG_SOURCES, logSummary } from "@backend/lib/logs";
import { fmtDateTime, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Error logs" };

const PER_PAGE = 50;

// What to do about the most common problems, shown next to the entry
function tipFor(r) {
  const m = r.message;
  if (r.source === "email") {
    if (/username or password|app password/i.test(m)) return { text: "Check the SMTP username and password in Site settings → Email. Gmail and Outlook need an app password.", href: "/adminportal/settings#email" };
    if (/connect|host|port|secure connection|couldn't be found/i.test(m)) return { text: "Check the SMTP server, port and security type in Site settings → Email, then send a test email.", href: "/adminportal/settings#email" };
    if (/sender/i.test(m)) return { text: "Use a “Send emails from” address that belongs to the SMTP account.", href: "/adminportal/settings#email" };
  }
  if (r.source === "google") return { text: "Open the Google connection and click Test connection.", href: "/adminportal/site-kit/connect" };
  if (r.source === "database") return { text: "The database was unreachable or returned an error. Check that MySQL is running and the DB_* values in backend/.env." };
  return null;
}

export default async function LogsPage({ searchParams }) {
  await requireAdmin({ perm: "logs" });
  const sp = await searchParams;
  const level = LOG_LEVELS[sp.level] ? sp.level : "";
  const source = LOG_SOURCES[sp.source] ? sp.source : "";
  const q = String(sp.q || "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page, 10) || 1);

  const where = [];
  const params = [];
  if (level) { where.push("level = ?"); params.push(level); }
  if (source) { where.push("source = ?"); params.push(source); }
  if (q) { where.push("(message LIKE ? OR details LIKE ? OR path LIKE ?)"); const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`; params.push(like, like, like); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [rows, [{ total }], summary, [{ maxId }]] = await Promise.all([
    query(`SELECT * FROM system_logs ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, PER_PAGE, (page - 1) * PER_PAGE]),
    query(`SELECT COUNT(*) AS total FROM system_logs ${whereSql}`, params),
    logSummary(),
    query("SELECT MAX(id) AS maxId FROM system_logs"),
  ]);
  const pages = Math.max(1, Math.ceil(Number(total) / PER_PAGE));
  const filtering = Boolean(level || source || q);
  const link = (over) => {
    const p = new URLSearchParams({ ...(level && { level }), ...(source && { source }), ...(q && { q }), ...over });
    return `/adminportal/logs${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <LogsSeen lastId={Number(maxId || 0)} />
      <div className="a-head">
        <h1>Error logs</h1>
        <p className="a-muted">Problems the website ran into (emails that failed, server errors, database issues, Google connection problems) and every email sent, so you can fix things without opening the server. Kept for {KEEP_DAYS} days.</p>
      </div>

      <div className="a-stats lg-stats">
        <Link href="/adminportal/logs?level=error" className={`lg-stat ${summary.errors_24h ? "is-bad" : "is-ok"}`}>
          <strong>{summary.errors_24h}</strong><span>Errors in the last 24 hours</span>
        </Link>
        <Link href="/adminportal/logs?level=warning" className={`lg-stat ${summary.warnings_24h ? "is-warn" : "is-ok"}`}>
          <strong>{summary.warnings_24h}</strong><span>Warnings in the last 24 hours</span>
        </Link>
        <Link href="/adminportal/logs?source=email&level=info" className="lg-stat is-ok">
          <strong>{summary.emails_sent_7d}</strong><span>Emails sent (7 days)</span>
        </Link>
        <Link href="/adminportal/logs?source=email&level=error" className={`lg-stat ${summary.emails_failed_7d ? "is-bad" : "is-ok"}`}>
          <strong>{summary.emails_failed_7d}</strong><span>Emails failed (7 days)</span>
        </Link>
      </div>

      <form className="a-card a-filters">
        <div className="a-field">
          <label htmlFor="level">Type</label>
          <select id="level" name="level" defaultValue={level}>
            <option value="">All types</option>
            {Object.entries(LOG_LEVELS).map(([k, v]) => <option key={k} value={k}>{v}{k === "info" ? " (sent emails)" : ""}</option>)}
          </select>
        </div>
        <div className="a-field">
          <label htmlFor="source">Area</label>
          <select id="source" name="source" defaultValue={source}>
            <option value="">Everything</option>
            {Object.entries(LOG_SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="a-field"><label htmlFor="q">Search</label><input id="q" name="q" type="search" defaultValue={q} placeholder="e.g. an email address or error text" /></div>
        <div className="a-filters__btns">
          <button className="a-btn a-btn--primary" type="submit">Apply</button>
          {filtering && <Link href="/adminportal/logs" className="a-link">Clear</Link>}
        </div>
      </form>

      <section className="a-card a-card--flush">
        <div className="a-card__head a-card__head--pad">
          <h2>{Number(total).toLocaleString("en-IN")} {Number(total) === 1 ? "entry" : "entries"}</h2>
          {Number(total) > 0 && (
            <form action={clearLogsAction} className="lg-clear">
              <select name="mode" aria-label="What to clear" defaultValue="old">
                <option value="old">Older than 30 days</option>
                <option value="info">Sent-email entries</option>
                <option value="all">Everything</option>
              </select>
              <ConfirmButton className="a-btn a-btn--ghost a-btn--sm" confirm="Delete these log entries? This can't be undone.">
                <AIcon name="trash" size={16} /> Clear
              </ConfirmButton>
            </form>
          )}
        </div>
        {rows.length === 0 ? (
          <div className="a-empty-state">
            <AIcon name="check" size={28} />
            <p>{filtering ? "Nothing matches these filters." : "No problems recorded. Errors and sent emails will appear here."}</p>
          </div>
        ) : (
          <ul className="lg-list">
            {rows.map((r) => {
              const tip = r.level !== "info" ? tipFor(r) : null;
              return (
                <li key={r.id} className={`lg-item lg-item--${r.level}`}>
                  <div className="lg-item__meta">
                    <span className={`lg-level lg-level--${r.level}`}>{LOG_LEVELS[r.level]}</span>
                    <span className="lg-source">{LOG_SOURCES[r.source] || r.source}</span>
                    <time dateTime={new Date(r.created_at).toISOString()} title={fmtDateTime(r.created_at)}>{timeAgo(r.created_at)} · {fmtDateTime(r.created_at)}</time>
                  </div>
                  <p className="lg-item__msg">{r.message}</p>
                  {r.path && <p className="lg-item__path a-muted a-small">{r.path}</p>}
                  {tip && (
                    <p className="lg-tip"><AIcon name="alert" size={14} /> {tip.text} {tip.href && <Link href={tip.href}>Fix it →</Link>}</p>
                  )}
                  {r.details && (
                    <details className="lg-details">
                      <summary>Technical details</summary>
                      <pre>{r.details}</pre>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {pages > 1 && (
          <nav className="a-pager" aria-label="Pages">
            {page > 1 ? <Link href={link({ page: page - 1 })} className="a-btn a-btn--ghost a-btn--sm">← Newer</Link> : <span />}
            <span className="a-muted a-small">Page {page} of {pages}</span>
            {page < pages ? <Link href={link({ page: page + 1 })} className="a-btn a-btn--ghost a-btn--sm">Older →</Link> : <span />}
          </nav>
        )}
      </section>
    </>
  );
}
