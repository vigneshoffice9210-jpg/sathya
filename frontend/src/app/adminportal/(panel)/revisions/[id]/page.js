import Link from "next/link";
import { notFound } from "next/navigation";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { restoreRevisionAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { query, queryOne } from "@backend/lib/db";
import { DEFAULT_PAGES, DEFAULT_SETTINGS } from "@backend/lib/defaults";
import { fmtDateTime } from "@backend/lib/format";
import { diffFields, editUrl, FIELD_LABELS, getRevision, snapshot } from "@backend/lib/revisions";
import { ENTITY_LABELS } from "@backend/lib/activity";

export const metadata = { title: "Compare versions" };

const VIEW_PERMISSION = { service: "seo", category: "seo", page: "seo", custom_page: "seo", post: "blog", settings: "settings" };
const RESTORE_PERMISSION = { service: "content", page: "content", custom_page: "content", category: "categories", post: "blog", settings: "settings" };

async function loadCurrent(type, id) {
  if (type === "service") return queryOne("SELECT * FROM services WHERE id = ?", [id]);
  if (type === "category") return queryOne("SELECT * FROM service_categories WHERE id = ?", [id]);
  if (type === "post") return queryOne("SELECT * FROM blog_posts WHERE id = ?", [id]);
  if (type === "custom_page") return queryOne("SELECT * FROM custom_pages WHERE id = ?", [id]);
  if (type === "page") return (await queryOne("SELECT * FROM pages WHERE page_key = ?", [id])) || DEFAULT_PAGES[id] || null;
  if (type === "settings") {
    const rows = await query("SELECT setting_key, setting_value FROM settings");
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value])) };
  }
  return null;
}

const show = (v) => {
  if (v == null || v === "") return <span className="a-muted">(empty)</span>;
  const s = String(v);
  return s.length > 1500 ? `${s.slice(0, 1500)}…` : s;
};

export default async function CompareRevision({ params }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const rev = await getRevision(Number.parseInt(id, 10) || 0);
  if (!rev) notFound();
  await requireAdmin({ perm: VIEW_PERMISSION[rev.entity_type] });

  const current = await loadCurrent(rev.entity_type, rev.entity_id);
  const now = current ? snapshot(rev.entity_type, current) : {};
  const changed = diffFields(rev.entity_type, rev.data, now);
  const back = editUrl(rev.entity_type, rev.entity_id);
  const canRestore = can(admin, RESTORE_PERMISSION[rev.entity_type]) && current;
  const name = now.title || now.name || DEFAULT_PAGES[rev.entity_id]?.label || ENTITY_LABELS[rev.entity_type];

  return (
    <>
      <p className="a-crumbs"><Link href={`${back}#versions`}>← Back to {name}</Link></p>
      <div className="a-head a-head--row">
        <div>
          <h1>Compare versions</h1>
          <p className="a-muted">
            {ENTITY_LABELS[rev.entity_type]} “{name}” – version saved {fmtDateTime(rev.created_at)}{rev.admin_name ? ` by ${rev.admin_name}` : ""}
            {rev.note ? ` (${rev.note})` : ""}
          </p>
        </div>
        {canRestore && changed.length > 0 && (
          <form action={restoreRevisionAction}>
            <input type="hidden" name="revision_id" value={rev.id} />
            <ConfirmButton className="a-btn a-btn--primary" confirm="Restore this version? The current content is kept in the history, so you can undo this.">
              Restore this version
            </ConfirmButton>
          </form>
        )}
      </div>

      {!current && <div className="a-alert a-alert--err">This item has been deleted, so the version can only be viewed.</div>}
      {changed.length === 0 ? (
        <div className="a-alert a-alert--ok">This version is identical to what&apos;s live now.</div>
      ) : (
        <section className="a-card a-card--flush">
          <div className="a-card__head a-card__head--pad">
            <h2>{changed.length} field{changed.length > 1 ? "s" : ""} differ</h2>
          </div>
          <div className="a-diff">
            <div className="a-diff__row a-diff__row--head">
              <span>Field</span><span>This version</span><span>Live now</span>
            </div>
            {changed.map((f) => (
              <div className="a-diff__row" key={f}>
                <span className="a-diff__field">{FIELD_LABELS[f] || f.replaceAll("_", " ")}</span>
                <span className="a-diff__old">{f === "smtp_pass" ? (rev.data[f] ? "•••••••• (hidden)" : show("")) : show(rev.data[f])}</span>
                <span className="a-diff__new">{f === "smtp_pass" ? (now[f] ? "•••••••• (hidden)" : show("")) : show(now[f])}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
