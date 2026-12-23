import Link from "next/link";
import { requireAdmin } from "@backend/lib/auth";
import { query, queryOne } from "@backend/lib/db";
import { fmtDateTime, STATUS_LABELS } from "@backend/lib/format";

export const metadata = { title: "Enquiries" };
const PER_PAGE = 20;

export default async function EnquiriesPage({ searchParams }) {
  await requireAdmin({ perm: "enquiries" });
  const sp = await searchParams;
  const status = STATUS_LABELS[sp.status] ? sp.status : "";
  const q = String(sp.q || "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page, 10) || 1);

  const where = [];
  const params = [];
  if (status) { where.push("status = ?"); params.push(status); }
  if (q) { where.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR service LIKE ?)"); params.push(...Array(4).fill(`%${q.replace(/[\\%_]/g, "\\$&")}%`)); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [{ total }, rows] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS total FROM enquiries ${whereSql}`, params),
    query(
      `SELECT id, name, email, phone, service, status, created_at FROM enquiries ${whereSql}
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, PER_PAGE, (page - 1) * PER_PAGE]
    ),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const link = (over) => {
    const u = new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...over });
    return `/adminportal/enquiries${u.size ? `?${u}` : ""}`;
  };

  return (
    <>
      <div className="a-head">
        <h1>Enquiries</h1>
        <p className="a-muted">{total} {total === 1 ? "enquiry" : "enquiries"}{status && ` · ${STATUS_LABELS[status]}`}{q && ` matching “${q}”`}</p>
      </div>
      {sp.deleted && <div className="a-alert a-alert--ok">Enquiry deleted.</div>}

      <div className="a-toolbar">
        <div className="a-chips">
          <Link href={q ? `/adminportal/enquiries?q=${encodeURIComponent(q)}` : "/adminportal/enquiries"} className={!status ? "active" : undefined}>All</Link>
          {Object.entries(STATUS_LABELS).map(([k, label]) => (
            <Link key={k} href={`/adminportal/enquiries?status=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={status === k ? "active" : undefined}>{label}</Link>
          ))}
        </div>
        <form className="a-search" action="/adminportal/enquiries">
          {status && <input type="hidden" name="status" value={status} />}
          <label htmlFor="q" className="sr-only">Search enquiries</label>
          <input id="q" name="q" type="search" placeholder="Search name, email, phone…" defaultValue={q} />
          <button type="submit" className="a-btn a-btn--ghost">Search</button>
        </form>
      </div>

      <div className="a-card a-card--flush">
        {rows.length === 0 ? (
          <p className="a-empty">{q || status ? "No enquiries match these filters." : "No enquiries yet. New contact form submissions will appear here."}</p>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr><th>Name</th><th>Contact</th><th>Service</th><th>Status</th><th>Received</th></tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td><Link href={`/adminportal/enquiries/${e.id}`} className="a-strong-link">{e.name}</Link></td>
                    <td><div>{e.email}</div><div className="a-muted a-small">{e.phone}</div></td>
                    <td>{e.service}</td>
                    <td><span className={`a-status a-status--${e.status}`}>{STATUS_LABELS[e.status]}</span></td>
                    <td className="a-nowrap">{fmtDateTime(e.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pages > 1 && (
        <nav className="a-pager" aria-label="Pagination">
          {page > 1 ? <Link href={link({ page: String(page - 1) })}>← Previous</Link> : <span />}
          <span className="a-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={link({ page: String(page + 1) })}>Next →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
