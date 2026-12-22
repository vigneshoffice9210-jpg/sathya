import { DirtyNote, FormSubmit } from "./ActionForm";
import AIcon from "./AIcon";
import MenuBox from "./MenuBox";
import RichEditor from "./RichEditor";
import SeoFields from "./SeoFields";
import { fmtDateTime } from "@backend/lib/format";

/** Editor for a page made in Admin → Pages → New page: content on the left; publishing, address and menu on the right. */
export default function CustomPageFields({ page = {}, canEdit = true, menu = null }) {
  const isNew = !page.id;
  const published = !!page.is_published;
  const path = page.slug ? `/${page.slug}` : null;

  return (
    <>
      {page.id && <input type="hidden" name="id" value={page.id} />}
      <div className="a-editor__main">
        <div className="a-card">
          {canEdit ? (
            <>
              <div className="a-field">
                <label htmlFor="title">Page heading (H1) *</label>
                <input id="title" name="title" required minLength={3} maxLength={200} defaultValue={page.title || ""} className="a-input--lg" placeholder="e.g. Pricing, Careers, Privacy policy" />
              </div>
              <div className="a-form__row">
                <div className="a-field">
                  <label htmlFor="eyebrow">Small heading <span className="a-muted">(optional)</span></label>
                  <input id="eyebrow" name="eyebrow" maxLength={80} defaultValue={page.eyebrow || ""} placeholder="e.g. Plans & pricing" />
                  <small className="a-hint">The short label above the heading.</small>
                </div>
                <div className="a-field">
                  <label htmlFor="lead">Intro text <span className="a-muted">(optional)</span></label>
                  <textarea id="lead" name="lead" rows={2} maxLength={600} defaultValue={page.lead || ""} />
                </div>
              </div>
              <div className="a-field">
                <label htmlFor="content">Content</label>
                <RichEditor name="content" defaultValue={page.content || ""} />
                <small className="a-hint">To show a form on this page, put <code>[[form:form-address]]</code> on a line of its own (see Forms).</small>
              </div>
            </>
          ) : (
            <>
              <p className="a-alert a-alert--info">Your role can edit the search-engine details below. The page itself is changed by an Editor or Administrator.</p>
              <div className="a-field">
                <span className="a-label">Page heading <span className="a-lock"><AIcon name="lock" size={12} /> Editors only</span></span>
                <div className="a-readonly">{page.title}</div>
              </div>
            </>
          )}
        </div>
        <SeoFields title={page.meta_title} description={page.meta_description} fallbackTitle={page.title} fallbackDescription={page.lead} path={path || "/your-page"} />
      </div>

      <aside className="a-editor__side">
        <div className="a-card a-publish">
          <h3>{isNew ? "Create page" : "Publish"}</h3>
          <p className="a-small">Status: <strong className={published ? "a-text-ok" : ""}>{published ? "Published" : isNew ? "New draft" : "Draft (not on the website)"}</strong></p>
          {canEdit ? (
            <div className={`a-publish__actions a-publish__actions--split${published ? " is-reversed" : ""}`}>
              <FormSubmit className={`a-btn ${published ? "a-btn--primary" : "a-btn--ghost"}`} name="status" value={published ? "published" : "draft"} pendingText="Saving…">{published ? "Update" : "Save draft"}</FormSubmit>
              <FormSubmit className={`a-btn ${published ? "a-btn--ghost" : "a-btn--primary"}`} name="status" value={published ? "draft" : "published"} pendingText="Saving…">{published ? "Unpublish" : "Publish"}</FormSubmit>
            </div>
          ) : (
            <div className="a-publish__actions"><FormSubmit className="a-btn a-btn--primary a-btn--block">Save SEO</FormSubmit></div>
          )}
          <DirtyNote />
          {!isNew && (
            <dl className="a-publish__meta">
              <dt>Last saved</dt><dd>{fmtDateTime(page.updated_at)}</dd>
              {published && path && <><dt>Page</dt><dd><a href={path} target="_blank" rel="noopener">View on website ↗</a></dd></>}
            </dl>
          )}
        </div>

        {canEdit && (
          <div className="a-card">
            <h3>Web address</h3>
            <div className="a-field">
              <label htmlFor="slug">Address</label>
              <div className="fb-prefix"><span>/</span><input id="slug" name="slug" maxLength={120} defaultValue={page.slug || ""} placeholder="made from the heading" /></div>
              <small className="a-hint">e.g. pricing → yoursite.com/pricing. Menu links follow if you change it.</small>
            </div>
          </div>
        )}

        {canEdit && menu && <MenuBox state={menu.state} defaultLabel={page.title} isNew={isNew} />}
      </aside>
    </>
  );
}
