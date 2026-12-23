import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { createFormAction, deleteFormAction, duplicateFormAction, toggleFormAction } from "@backend/actions/forms-actions";
import { requireAdmin } from "@backend/lib/auth";
import { listForms } from "@backend/lib/forms";
import { TEMPLATES } from "@backend/lib/form-builder";
import { timeAgo } from "@backend/lib/format";

export const metadata = { title: "Forms" };

export default async function FormsPage({ searchParams }) {
  await requireAdmin({ perm: "forms" });
  const sp = await searchParams;
  const forms = await listForms();

  return (
    <>
      <div className="a-head">
        <h1>Forms</h1>
        <p className="a-muted">Build any form you need (quote requests, callbacks, job applications, feedback…) without code. Each form is fully validated, saves every submission here and can email your team and the sender.</p>
      </div>
      {sp.deleted && <div className="a-alert a-alert--ok">The form and its submissions were deleted.</div>}

      {forms.length > 0 && (
        <section className="a-card a-card--flush">
          <div className="a-table-wrap">
            <table className="a-table">
              <thead><tr><th>Form</th><th>Status</th><th>Submissions</th><th>Last received</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {forms.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <Link href={`/adminportal/forms/${f.id}`}><strong>{f.name}</strong></Link>
                      <div className="a-muted a-small"><code>/forms/{f.slug}</code></div>
                    </td>
                    <td>
                      <form action={toggleFormAction}>
                        <input type="hidden" name="id" value={f.id} />
                        <button type="submit" className={`a-pill ${f.is_active ? "a-pill--on" : "a-pill--off"} fm-toggle`} title={f.is_active ? "Click to switch off" : "Click to make it live"}>
                          {f.is_active ? "● Live" : "○ Off"}
                        </button>
                      </form>
                    </td>
                    <td>
                      <Link href={`/adminportal/forms/${f.id}/submissions`} className="fm-count">
                        {Number(f.total || 0).toLocaleString("en-IN")}
                        {Number(f.unread) > 0 && <span className="a-badge">{f.unread} new</span>}
                      </Link>
                    </td>
                    <td className="a-muted a-small a-nowrap">{f.last_at ? timeAgo(f.last_at) : "–"}</td>
                    <td className="a-actions">
                      <Link href={`/adminportal/forms/${f.id}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="pen" size={14} /> Edit</Link>
                      <Link href={`/adminportal/forms/${f.id}/submissions`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="inbox" size={14} /> Submissions</Link>
                      <form action={duplicateFormAction}><input type="hidden" name="id" value={f.id} /><button type="submit" className="a-btn a-btn--ghost a-btn--sm" title="Make a copy"><AIcon name="copy" size={14} /> Copy</button></form>
                      <form action={deleteFormAction}>
                        <input type="hidden" name="id" value={f.id} />
                        <ConfirmButton className="a-btn a-btn--ghost a-btn--sm fm-del" confirm={`Delete the form “${f.name}” and all ${f.total || 0} of its submissions? This can't be undone.`}>
                          <AIcon name="trash" size={14} /> Delete
                        </ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="a-card">
        <h2 className="a-card__title"><AIcon name="plus" size={18} /> {forms.length ? "Create another form" : "Create your first form"}</h2>
        <p className="a-muted a-small">Pick a starting point. You can change every field afterwards.</p>
        <div className="fm-templates">
          {Object.entries(TEMPLATES).map(([key, t]) => (
            <form action={createFormAction} key={key}>
              <input type="hidden" name="template" value={key} />
              <button type="submit" className="fm-template">
                <strong>{t.name}</strong>
                <span>{t.description}</span>
                <span className="fm-template__n">{t.fields().length} fields</span>
              </button>
            </form>
          ))}
        </div>
      </section>
    </>
  );
}
