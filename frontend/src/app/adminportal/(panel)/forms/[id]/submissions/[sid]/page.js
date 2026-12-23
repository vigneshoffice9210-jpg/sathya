import Link from "next/link";
import { notFound } from "next/navigation";
import AIcon from "@/components/admin/AIcon";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { deleteSubmissionAction, setSubmissionStatusAction } from "@backend/actions/forms-actions";
import { requireAdmin } from "@backend/lib/auth";
import { query, queryOne } from "@backend/lib/db";
import { getFormById, shapeSubmission } from "@backend/lib/forms";
import { fmtDateTime, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Form submission" };

export default async function SubmissionPage({ params }) {
  await requireAdmin({ perm: "forms" });
  const { id: rawId, sid: rawSid } = await params;
  const id = Number.parseInt(rawId, 10);
  const sid = Number.parseInt(rawSid, 10);
  const [form, row] = await Promise.all([getFormById(id), queryOne("SELECT * FROM form_submissions WHERE id = ? AND form_id = ?", [sid, id])]);
  if (!form || !row) notFound();
  const s = shapeSubmission(row);
  // Opening a new submission marks it as read
  if (s.status === "new") await query("UPDATE form_submissions SET status = 'read' WHERE id = ?", [sid]);
  const [prev, next] = await Promise.all([
    queryOne("SELECT id FROM form_submissions WHERE form_id = ? AND id > ? ORDER BY id ASC LIMIT 1", [id, sid]),
    queryOne("SELECT id FROM form_submissions WHERE form_id = ? AND id < ? ORDER BY id DESC LIMIT 1", [id, sid]),
  ]);
  const subject = encodeURIComponent(`Re: your ${form.name} request`);

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <Link href={`/adminportal/forms/${id}/submissions`} className="a-back">← {form.name}: submissions</Link>
          <h1>Submission #{s.id}</h1>
          <p className="a-muted">Received {timeAgo(s.created_at)} · {fmtDateTime(s.created_at)}</p>
        </div>
        <div className="a-row">
          {prev && <Link href={`/adminportal/forms/${id}/submissions/${prev.id}`} className="a-btn a-btn--ghost a-btn--sm">← Newer</Link>}
          {next && <Link href={`/adminportal/forms/${id}/submissions/${next.id}`} className="a-btn a-btn--ghost a-btn--sm">Older →</Link>}
        </div>
      </div>

      <div className="fm-detail">
        <section className="a-card">
          <dl className="fm-answers">
            {s.data.map((d) => (
              <div key={d.key}>
                <dt>{d.label}</dt>
                <dd>{d.value ? (d.value.includes("@") && /^[^\s@]+@[^\s@]+$/.test(d.value) ? <a href={`mailto:${d.value}`}>{d.value}</a> : /^https?:\/\//.test(d.value) ? <a href={d.value} target="_blank" rel="noopener noreferrer nofollow">{d.value}</a> : d.value) : <span className="a-muted">–</span>}</dd>
              </div>
            ))}
          </dl>
        </section>
        <aside>
          <section className="a-card">
            <h2 className="a-card__title">Actions</h2>
            <div className="fm-actions">
              {s.email && <a href={`mailto:${s.email}?subject=${subject}`} className="a-btn a-btn--primary"><AIcon name="send" size={16} /> Reply by email</a>}
              <form action={setSubmissionStatusAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="status" value={s.status === "archived" ? "read" : "archived"} />
                <button type="submit" className="a-btn a-btn--ghost"><AIcon name="inbox" size={16} /> {s.status === "archived" ? "Move back to inbox" : "Archive"}</button>
              </form>
              <form action={setSubmissionStatusAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="status" value="new" />
                <button type="submit" className="a-btn a-btn--ghost"><AIcon name="mail" size={16} /> Mark as unread</button>
              </form>
              <form action={deleteSubmissionAction}>
                <input type="hidden" name="id" value={s.id} />
                <ConfirmButton className="a-btn a-btn--ghost fm-del" confirm="Delete this submission? This can't be undone."><AIcon name="trash" size={16} /> Delete</ConfirmButton>
              </form>
            </div>
          </section>
          <section className="a-card">
            <h2 className="a-card__title">Details</h2>
            <dl className="fm-meta">
              <div><dt>Sent from</dt><dd>{s.page_url ? <a href={s.page_url} target="_blank" rel="noopener">{s.page_url}</a> : "–"}</dd></div>
              <div><dt>IP address</dt><dd>{s.ip || "–"}</dd></div>
              <div><dt>Browser</dt><dd className="a-small">{s.user_agent || "–"}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}
