import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { deleteEnquiryAction, updateEnquiryAction } from "@backend/actions/admin-actions";
import { requireAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { fmtDateTime, STATUS_LABELS } from "@backend/lib/format";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }) {
  await requireAdmin({ perm: "enquiries" });
  const { id } = await params;
  const e = await queryOne("SELECT * FROM enquiries WHERE id = ?", [Number.parseInt(id, 10) || 0]);
  if (!e) notFound();
  const tel = e.phone.replace(/[^\d+]/g, "");
  const wa = tel.replace(/^\+/, "");

  return (
    <>
      <p className="a-small"><Link href="/adminportal/enquiries">← All enquiries</Link></p>
      <div className="a-head">
        <h1>{e.name}</h1>
        <p className="a-muted">
          <span className={`a-status a-status--${e.status}`}>{STATUS_LABELS[e.status]}</span> · Received {fmtDateTime(e.created_at)}
        </p>
      </div>

      <div className="a-grid2 a-grid2--wide">
        <section className="a-card">
          <h2>Enquiry details</h2>
          <dl className="a-dl">
            <dt>Service</dt><dd>{e.service}</dd>
            <dt>Budget</dt><dd>{e.budget || "Not specified"}</dd>
            <dt>Email</dt><dd><a href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: your ${e.service} enquiry`)}`}>{e.email}</a></dd>
            <dt>Phone</dt><dd><a href={`tel:${tel}`}>{e.phone}</a></dd>
          </dl>
          <h3>Project details</h3>
          <p className="a-message">{e.message}</p>
          <div className="a-row">
            <a className="a-btn a-btn--primary" href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: your ${e.service} enquiry`)}`}>Reply by email</a>
            <a className="a-btn a-btn--ghost" href={`tel:${tel}`}>Call</a>
            <a className="a-btn a-btn--ghost" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
          <p className="a-muted a-small" style={{ marginTop: 18 }}>IP {e.ip || "—"} · Last updated {fmtDateTime(e.updated_at)}</p>
        </section>

        <div>
          <section className="a-card">
            <h2>Follow-up</h2>
            <ActionForm action={updateEnquiryAction} submitLabel="Save follow-up">
              <input type="hidden" name="id" value={e.id} />
              <div className="a-field">
                <label htmlFor="status">Status</label>
                <select id="status" name="status" defaultValue={e.status}>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="a-field">
                <label htmlFor="notes">Internal notes</label>
                <textarea id="notes" name="notes" rows={6} defaultValue={e.notes || ""} placeholder="Calls made, quote sent, next steps… (only visible to your team)" />
              </div>
            </ActionForm>
          </section>

          <section className="a-card a-card--danger">
            <h2>Delete enquiry</h2>
            <p className="a-muted a-small">Permanently removes this enquiry and its notes.</p>
            <form action={deleteEnquiryAction}>
              <input type="hidden" name="id" value={e.id} />
              <ConfirmButton confirm={`Delete the enquiry from ${e.name}? This can't be undone.`}>Delete enquiry from {e.name}</ConfirmButton>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
