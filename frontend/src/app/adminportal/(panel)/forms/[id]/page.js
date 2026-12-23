import Link from "next/link";
import { notFound } from "next/navigation";
import AIcon from "@/components/admin/AIcon";
import FormBuilder from "@/components/admin/FormBuilder";
import { requireAdmin } from "@backend/lib/auth";
import { queryOne } from "@backend/lib/db";
import { getFormById } from "@backend/lib/forms";
import { SITE_URL } from "@backend/lib/site";

export const metadata = { title: "Edit form" };

export default async function EditFormPage({ params, searchParams }) {
  await requireAdmin({ perm: "forms" });
  const id = Number.parseInt((await params).id, 10);
  const sp = await searchParams;
  const form = Number.isFinite(id) ? await getFormById(id) : null;
  if (!form) notFound();
  const counts = await queryOne("SELECT COUNT(*) AS total, SUM(status = 'new') AS unread FROM form_submissions WHERE form_id = ?", [id]);

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <Link href="/adminportal/forms" className="a-back">← All forms</Link>
          <h1>{form.name}</h1>
        </div>
        <Link href={`/adminportal/forms/${id}/submissions`} className="a-btn a-btn--ghost">
          <AIcon name="inbox" size={16} /> Submissions ({Number(counts.total || 0)}){Number(counts.unread) > 0 && <span className="a-badge">{counts.unread} new</span>}
        </Link>
      </div>
      {sp.created && (
        <div className="a-alert a-alert--info">
          Your form is ready to edit. Change the fields, set where emails go, then switch <strong>Form is live</strong> on and save.
        </div>
      )}
      <FormBuilder form={form} siteUrl={SITE_URL} isNew={Boolean(sp.created)} />
    </>
  );
}
