import Link from "next/link";
import { notFound } from "next/navigation";
import AIcon from "@/components/admin/AIcon";
import { markAllReadAction } from "@backend/actions/forms-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { getFormById, shapeSubmission } from "@backend/lib/forms";
import { isInput } from "@backend/lib/form-builder";
import { fmtDateTime, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Form submissions" };

const PER_PAGE = 30;
const STATUS = { new: "New", read: "Read", archived: "Archived" };

export default async function SubmissionsPage({ params, searchParams }) {
  await requireAdmin({ perm: "forms" });
  const id = Number.parseInt((await params).id, 10);
  const sp = await searchParams;
  const form = Number.isFinite(id) ? await getFormById(id) : null;
  if (!form) notFound();

  const status = STATUS[sp.status] ? sp.status : "";
  const q = String(sp.q || "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page, 10) || 1);
  const where = ["form_id = ?"];
  const args = [id];
  if (status) { where.push("status = ?"); args.push(status); } else { where.push("status <> 'archived'"); }
  if (q) { where.push("data LIKE ?"); args.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`); }
  const whereSql = where.join(" AND ");

  const [rows, [{ total }], [{ unread }]] = await Promise.all([
    query(`SELECT * FROM form_submissions WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, PER_PAGE, (page - 1) * PER_PAGE]),
    query(`SELECT COUNT(*) AS total FROM form_submissions WHERE ${whereSql}`, args),
    query("SELECT COUNT(*) AS unread FROM form_submissions WHERE form_id = ? AND status = 'new'", [id]),
  ]);
  const subs = rows.map(shapeSubmission);
  // Show the first three questions as columns
  const cols = form.fields.filter(isInput).filter((f) => f.type !== "checkbox").slice(0, 3);
  const pages = Math.max(1, Math.ceil(Number(total) / PER_PAGE));
  const link = (over) => {
    const p = new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...over });
    return `/adminportal/forms/${id}/submissions${p.size ? `?${p}` : ""}`;
  };
  const cell = (s, key) => s.data.find((d) => d.key === key)?.value || "";

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <Link href="/adminportal/forms" className="a-back">← All forms</Link>
          <h1>{form.name}: submissions</h1>
          <p className="a-muted">Everything visitors sent through this form. New ones are marked until you open them.</p>
        </div>
        <div className="a-row">
          <a href={`/adminportal/api/forms/${id}/export${status ? `?status=${status}` : ""}`} className="a-btn a-btn--ghost"><AIcon name="down" size={16} /> Download CSV</a>
          <Link href={`/adminportal/forms/${id}`} className="a-btn a-btn--ghost"><AIcon name="pen" size={16} /> Edit form</Link>
        </div>
      </div>
      {sp.deleted && <div className="a-alert a-alert--ok">Submission deleted.</div>}

      <form className="a-card a-filters">
        <div className="a-field">
          <label htmlFor="status">Show</label>
          <select id="status" name="status" defaultValue={status}>
            <option value="">New and read</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v} only</option>)}
          </select>
        </div>
        <div className="a-field"><label htmlFor="q">Search</label><input id="q" name="q" type="search" defaultValue={q} placeholder="Name, email, any answer…" /></div>
        <div className="a-filters__btns">
          <button type="submit" className="a-btn a-btn--primary">Apply</button>
          {(status || q) && <Link href={`/adminportal/forms/${id}/submissions`} className="a-link">Clear</Link>}
        </div>
      </form>

      <section className="a-card a-card--flush">
        <div className="a-card__head a-card__head--pad">
          <h2>{Number(total).toLocaleString("en-IN")} submission{Number(total) === 1 ? "" : "s"}</h2>
          {Number(unread) > 0 && (
            <form action={markAllReadAction}>
              <input type="hidden" name="form_id" value={id} />
              <button type="submit" className="a-btn a-btn--ghost a-btn--sm"><AIcon name="check" size={14} /> Mark all {unread} as read</button>
            </form>
          )}
        </div>
        {subs.length === 0 ? (
          <div className="a-empty-state">
            <AIcon name="inbox" size={28} />
            <p>{status || q ? "Nothing matches these filters." : form.isActive ? `No submissions yet. Share /forms/${form.slug} or add [[form:${form.slug}]] to a blog post.` : "No submissions yet. Switch the form on so visitors can use it."}</p>
          </div>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead><tr><th>Received</th>{cols.map((c) => <th key={c.key}>{c.label}</th>)}<th>Status</th></tr></thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.id} className={s.status === "new" ? "fm-row--new" : undefined}>
                    <td className="a-nowrap" title={fmtDateTime(s.created_at)}>
                      <Link href={`/adminportal/forms/${id}/submissions/${s.id}`}>{timeAgo(s.created_at)}</Link>
                      <div className="a-muted a-small">{fmtDateTime(s.created_at)}</div>
                    </td>
                    {cols.map((c, i) => (
                      <td key={c.key} className="fm-cell">{i === 0 ? <Link href={`/adminportal/forms/${id}/submissions/${s.id}`}>{cell(s, c.key) || "–"}</Link> : cell(s, c.key) || <span className="a-muted">–</span>}</td>
                    ))}
                    <td><span className={`a-pill ${s.status === "new" ? "a-pill--warn" : s.status === "read" ? "a-pill--ok" : ""}`}>{STATUS[s.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
