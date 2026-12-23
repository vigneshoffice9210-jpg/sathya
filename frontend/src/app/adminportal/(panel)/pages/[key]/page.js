import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm, { DirtyNote, FormSubmit } from "@/components/admin/ActionForm";
import AIcon from "@/components/admin/AIcon";
import MenuBox from "@/components/admin/MenuBox";
import RevisionHistory from "@/components/admin/RevisionHistory";
import SeoFields from "@/components/admin/SeoFields";
import { savePageAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { queryOne } from "@backend/lib/db";
import { DEFAULT_PAGES } from "@backend/lib/defaults";
import { fmtDateTime } from "@backend/lib/format";
import { mainMenuState } from "@backend/lib/menus";

export const metadata = { title: "Edit page" };

const LABELS = {
  eyebrow: ["Small heading", "The short label above the main heading."],
  title: ["Main heading (H1)", "The page's biggest heading – include your main keyword."],
  lead: ["Intro text", "One or two sentences under the heading."],
};

export default async function EditPage({ params, searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const { key } = await params;
  const sp = await searchParams;
  const def = DEFAULT_PAGES[key];
  if (!def) notFound();
  const row = (await queryOne("SELECT * FROM pages WHERE page_key = ?", [key])) || {};
  const page = { ...def, ...Object.fromEntries(Object.entries(row).filter(([, v]) => v != null && v !== "")) };
  const canEdit = can(admin, "content");
  const fields = def.fields || ["eyebrow", "title", "lead"];
  const menuState = can(admin, "menus") ? await mainMenuState(def.path) : undefined;

  return (
    <>
      <p className="a-crumbs"><Link href="/adminportal/pages">Pages</Link> / <span>{def.label}</span></p>
      <div className="a-head"><h1>Edit page: {def.label}</h1></div>

      <ActionForm action={savePageAction} hideActions className="a-form a-editor">
        <input type="hidden" name="page_key" value={key} />
        <div className="a-editor__main">
          <div className="a-card">
            <h3>Page banner</h3>
            {!canEdit && <p className="a-alert a-alert--info">Your role can edit the search-engine details below. Banner text is changed by an Editor or Administrator.</p>}
            {fields.map((f) =>
              canEdit ? (
                <div className="a-field" key={f}>
                  <label htmlFor={f}>{LABELS[f][0]}</label>
                  {f === "lead" ? (
                    <textarea id={f} name={f} rows={3} maxLength={600} defaultValue={page[f] || ""} />
                  ) : (
                    <input id={f} name={f} maxLength={f === "title" ? 200 : 80} defaultValue={page[f] || ""} className={f === "title" ? "a-input--lg" : undefined} />
                  )}
                  <small className="a-hint">{LABELS[f][1]}</small>
                </div>
              ) : (
                <div className="a-field" key={f}>
                  <span className="a-label">{LABELS[f][0]} <span className="a-lock"><AIcon name="lock" size={12} /> Editors only</span></span>
                  <div className="a-readonly">{page[f]}</div>
                </div>
              )
            )}
            {key === "home" && <p className="a-hint">The home page headline (“We build websites, mobile apps…”) is animated and stays fixed.</p>}
          </div>
          <SeoFields title={row.meta_title} description={row.meta_description} fallbackTitle={def.meta_title} fallbackDescription={def.meta_description} path={def.path} />
        </div>
        <aside className="a-editor__side">
          <div className="a-card a-publish">
            <h3>Save</h3>
            <div className="a-publish__actions">
              <FormSubmit className="a-btn a-btn--primary a-btn--block">Save page</FormSubmit>
              <DirtyNote />
            </div>
            <dl className="a-publish__meta">
              <dt>Last saved</dt><dd>{row.updated_at ? fmtDateTime(row.updated_at) : "Never (showing defaults)"}</dd>
              <dt>Page</dt><dd><a href={def.path} target="_blank" rel="noopener">View on website ↗</a></dd>
            </dl>
          </div>
          {menuState !== undefined && <MenuBox state={menuState} defaultLabel={def.label} />}
          <div className="a-card a-tip">
            <h3>Tip</h3>
            <p className="a-small">Leave a field empty to go back to the original text. Every save is kept in the version history below.</p>
          </div>
        </aside>
      </ActionForm>

      <div className="a-editor a-editor--below">
        <div className="a-editor__main">
          <RevisionHistory type="page" id={key} canRestore={canEdit} restored={sp.restored} restoreError={sp.restore_error} />
        </div>
      </div>
    </>
  );
}
