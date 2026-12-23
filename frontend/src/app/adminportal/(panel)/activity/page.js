import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { ACTION_LABELS, ENTITY_LABELS } from "@backend/lib/activity";
import { editUrl } from "@backend/lib/revisions";
import { fmtDateTime, initials, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Activity log" };

const PER_PAGE = 50;
const LINKABLE = { service: 1, category: 1, post: 1, page: 1, settings: 1 };

function entityLink(r) {
  if (r.entity_type === "enquiry") return `/adminportal/enquiries/${r.entity_id}`;
  if (r.entity_type === "user") return `/adminportal/users/${r.entity_id}`;
  if (LINKABLE[r.entity_type]) return editUrl(r.entity_type, r.entity_id);
  return null;
}

export default async function ActivityPage({ searchParams }) {
  await requireAdmin({ perm: "activity" });
  const sp = await searchParams;
  const who = Number.parseInt(sp.who, 10) || 0;
  const action = ACTION_LABELS[sp.action] ? sp.action : "";
  const type = ENTITY_LABELS[sp.type] ? sp.type : "";
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from || "") ? sp.from : "";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to || "") ? sp.to : "";
  const page = Math.max(1, Number.parseInt(sp.page, 10) || 1);

  const where = [];
  const params = [];
  if (who) { where.push("admin_id = ?"); params.push(who); }
  if (action) { where.push("action = ?"); params.push(action); }
  if (type) { where.push("entity_type = ?"); params.push(type); }
  // Dates are picked in IST; stored times are UTC
  if (from) { where.push("created_at >= ?"); params.push(new Date(`${from}T00:00:00+05:30`)); }
  if (to) { where.push("created_at < ?"); params.push(new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 86400000)); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [rows, [{ total }], people] = await Promise.all([
    query(`SELECT * FROM activity_log ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, PER_PAGE, (page - 1) * PER_PAGE]),
    query(`SELECT COUNT(*) AS total FROM activity_log ${whereSql}`, params),
    query("SELECT id, name FROM admins ORDER BY name"),
  ]);
  const pages = Math.max(1, Math.ceil(Number(total) / PER_PAGE));
  const filtering = Boolean(who || action || type || from || to);
  const link = (over) => {
    const p = new URLSearchParams({ ...(who && { who }), ...(action && { action }), ...(type && { type }), ...(from && { from }), ...(to && { to }), ...over });
    return `/adminportal/activity${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <div className="a-head">
        <h1>Activity log</h1>
        <p className="a-muted">Every sign-in and every change made in the admin panel: who did it, what changed and when.</p>
      </div>

      <form className="a-card a-filters">
        <div className="a-field">
          <label htmlFor="who">Person</label>
          <select id="who" name="who" defaultValue={who || ""}>
            <option value="">Everyone</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="a-field">
          <label htmlFor="action">Action</label>
          <select id="action" name="action" defaultValue={action}>
            <option value="">All actions</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="a-field">
          <label htmlFor="type">Area</label>
          <select id="type" name="type" defaultValue={type}>
            <option value="">Everything</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="a-field"><label htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={from} /></div>
        <div className="a-field"><label htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={to} /></div>
        <div className="a-filters__btns">
          <button className="a-btn a-btn--primary" type="submit">Apply</button>
          {filtering && <Link href="/adminportal/activity" className="a-link">Clear</Link>}
        </div>
      </form>

      <section className="a-card a-card--flush">
        <div className="a-card__head a-card__head--pad">
          <h2>{Number(total).toLocaleString("en-IN")} {Number(total) === 1 ? "entry" : "entries"}</h2>
        </div>
        {rows.length === 0 ? (
          <div className="a-empty-state"><AIcon name="history" size={28} /><p>No activity {filtering ? "matches these filters" : "recorded yet"}.</p></div>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table a-table--log">
              <thead><tr><th>When</th><th>Who</th><th>What happened</th><th>IP address</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const href = r.action !== "delete" ? entityLink(r) : null;
                  return (
                    <tr key={r.id}>
                      <td className="a-nowrap" title={fmtDateTime(r.created_at)}>
                        <div>{timeAgo(r.created_at)}</div>
                        <div className="a-muted a-small">{fmtDateTime(r.created_at)}</div>
                      </td>
                      <td className="a-nowrap">
                        {r.admin_name ? (
                          <span className="a-who"><span className="a-avatar a-avatar--sm" aria-hidden="true">{initials(r.admin_name)}</span>{r.admin_name}</span>
                        ) : <span className="a-muted">Unknown visitor</span>}
                      </td>
                      <td>
                        <span className={`a-act a-act--${r.action}`}>{ACTION_LABELS[r.action] || r.action}</span>
                        {r.entity_type && <span className="a-muted a-small"> · {ENTITY_LABELS[r.entity_type] || r.entity_type}</span>}
                        <div>{href ? <Link href={href}>{r.summary}</Link> : r.summary}</div>
                      </td>
                      <td className="a-muted a-small a-nowrap">{r.ip || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {pages > 1 && (
        <nav className="a-pager" aria-label="Pages">
          {page > 1 ? <Link href={link({ page: page - 1 })} className="a-btn a-btn--ghost">← Newer</Link> : <span />}
          <span className="a-muted a-small">Page {page} of {pages}</span>
          {page < pages ? <Link href={link({ page: page + 1 })} className="a-btn a-btn--ghost">Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
