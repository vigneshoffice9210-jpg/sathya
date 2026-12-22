import { DirtyNote, FormSubmit } from "./ActionForm";
import ImageField from "./ImageField";
import SeoFields from "./SeoFields";
import AIcon from "./AIcon";
import MenuBox from "./MenuBox";
import { fmtDateTime } from "@backend/lib/format";

/** Read-only view shown to roles that may only edit SEO fields. */
function Locked({ label, children }) {
  return (
    <div className="a-field">
      <span className="a-label">{label} <span className="a-lock"><AIcon name="lock" size={12} /> Editors only</span></span>
      <div className="a-readonly">{children || <span className="a-muted">—</span>}</div>
    </div>
  );
}

function PublishBox({ title, isNew, updatedAt, viewUrl, children, saveLabel }) {
  return (
    <div className="a-card a-publish">
      <h3>{title}</h3>
      {children}
      <div className="a-publish__actions">
        <FormSubmit className="a-btn a-btn--primary a-btn--block">{saveLabel || (isNew ? "Create" : "Save changes")}</FormSubmit>
        <DirtyNote />
      </div>
      {!isNew && (
        <dl className="a-publish__meta">
          {updatedAt && <><dt>Last saved</dt><dd>{fmtDateTime(updatedAt)}</dd></>}
          {viewUrl && <><dt>Page</dt><dd><a href={viewUrl} target="_blank" rel="noopener">View on website ↗</a></dd></>}
        </dl>
      )}
    </div>
  );
}

/** Service editor: content on the left, publishing, image and SEO on the right. */
export function ServiceFields({ service = {}, categories, canEdit = true, menu = null }) {
  const cat = categories.find((c) => c.id === service.category_id);
  const viewUrl = cat && service.slug ? `/services/${cat.slug}/${service.slug}` : null;
  const isNew = !service.id;

  return (
    <>
      {service.id && <input type="hidden" name="id" value={service.id} />}
      <div className="a-editor__main">
        <div className="a-card">
          {canEdit ? (
            <>
              <div className="a-field">
                <label htmlFor="title">Service name *</label>
                <input id="title" name="title" required maxLength={160} defaultValue={service.title || ""} className="a-input--lg" placeholder="e.g. WordPress Development" />
              </div>
              <div className="a-field">
                <label htmlFor="summary">Short summary *</label>
                <textarea id="summary" name="summary" rows={2} required maxLength={500} defaultValue={service.summary || ""} />
                <small className="a-hint">One or two sentences. Shown on service cards and used in Google if no meta description is set.</small>
              </div>
              <div className="a-field">
                <label htmlFor="content">Page content</label>
                <textarea id="content" name="content" rows={10} defaultValue={service.content || ""} />
                <small className="a-hint">Leave a blank line between paragraphs.</small>
              </div>
              <div className="a-field">
                <label htmlFor="features">What&apos;s included</label>
                <textarea id="features" name="features" rows={6} defaultValue={service.features || ""} placeholder={"Responsive design\nSEO-ready pages\nContact form"} />
                <small className="a-hint">One item per line – shown as a checklist on the page.</small>
              </div>
            </>
          ) : (
            <>
              <p className="a-alert a-alert--info">Your role can edit the search-engine details on the right. Content changes are made by an Editor or Administrator.</p>
              <Locked label="Service name">{service.title}</Locked>
              <Locked label="Short summary">{service.summary}</Locked>
            </>
          )}
        </div>
        <SeoFields
          title={service.meta_title}
          description={service.meta_description}
          fallbackTitle={service.title ? `${service.title} – ${cat?.name || ""}` : ""}
          fallbackDescription={service.summary}
          path={viewUrl || "/services"}
        />
      </div>

      <aside className="a-editor__side">
        <PublishBox title={isNew ? "Create service" : "Publish"} isNew={isNew} updatedAt={service.updated_at} viewUrl={service.is_published ? viewUrl : null}>
          {canEdit ? (
            <label className="a-switch">
              <input type="checkbox" name="is_published" defaultChecked={service.is_published ?? true} />
              <span className="a-switch__track" aria-hidden="true" />
              <span>Visible on the website</span>
            </label>
          ) : (
            <p className="a-small">Status: <strong>{service.is_published ? "Published" : "Hidden"}</strong></p>
          )}
        </PublishBox>

        {canEdit && menu && <MenuBox state={menu.state} defaultLabel={service.title} isNew={isNew} />}

        {canEdit && (
          <div className="a-card">
            <h3>Organise</h3>
            <div className="a-field">
              <label htmlFor="category_id">Category *</label>
              <select id="category_id" name="category_id" required defaultValue={service.category_id || categories[0]?.id}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="a-field">
              <label htmlFor="slug">URL slug</label>
              <input id="slug" name="slug" maxLength={120} defaultValue={service.slug || ""} placeholder="made from the name" />
              <small className="a-hint">e.g. wordpress-development. Changing it changes the page address.</small>
            </div>
            <div className="a-field">
              <label htmlFor="sort_order">Display order</label>
              <input id="sort_order" name="sort_order" type="number" min="0" max="999" defaultValue={service.sort_order ?? 0} />
              <small className="a-hint">Lower numbers appear first.</small>
            </div>
          </div>
        )}

        {canEdit && (
          <div className="a-card">
            <ImageField name="image_url" fileName="image_file" label="Service image" value={service.image_url || ""} hint="Optional – the category image is used if empty." />
          </div>
        )}
      </aside>
    </>
  );
}

/** Category editor, same layout. */
export function CategoryFields({ category = {}, canEdit = true }) {
  const isNew = !category.id;
  const viewUrl = category.slug ? `/services/${category.slug}` : null;
  return (
    <>
      {category.id && <input type="hidden" name="id" value={category.id} />}
      <div className="a-editor__main">
        <div className="a-card">
          {canEdit ? (
            <>
              <div className="a-field">
                <label htmlFor="name">Category name *</label>
                <input id="name" name="name" required maxLength={120} defaultValue={category.name || ""} className="a-input--lg" />
              </div>
              <div className="a-field">
                <label htmlFor="description">Short description *</label>
                <textarea id="description" name="description" rows={2} required maxLength={500} defaultValue={category.description || ""} />
              </div>
              <div className="a-field">
                <label htmlFor="intro">Overview paragraph</label>
                <textarea id="intro" name="intro" rows={5} defaultValue={category.intro || ""} />
              </div>
            </>
          ) : (
            <>
              <p className="a-alert a-alert--info">Your role can edit the search-engine details below. Other changes are made by an Administrator.</p>
              <Locked label="Category name">{category.name}</Locked>
              <Locked label="Short description">{category.description}</Locked>
            </>
          )}
        </div>
        <SeoFields title={category.meta_title} description={category.meta_description} fallbackTitle={category.name} fallbackDescription={category.description} path={viewUrl || "/services"} />
      </div>
      <aside className="a-editor__side">
        <PublishBox title={isNew ? "Create category" : "Save"} isNew={isNew} updatedAt={category.updated_at} viewUrl={viewUrl} />
        {canEdit && (
          <div className="a-card">
            <h3>Organise</h3>
            <div className="a-field">
              <label htmlFor="slug">URL slug</label>
              <input id="slug" name="slug" maxLength={120} defaultValue={category.slug || ""} placeholder="made from the name" />
            </div>
            <div className="a-field">
              <label htmlFor="icon">Icon</label>
              <select id="icon" name="icon" defaultValue={category.icon || "code"}>
                <option value="code">Code</option>
                <option value="mobile">Mobile</option>
                <option value="chart">Chart</option>
              </select>
            </div>
            <div className="a-field">
              <label htmlFor="sort_order">Display order</label>
              <input id="sort_order" name="sort_order" type="number" min="0" max="999" defaultValue={category.sort_order ?? 0} />
            </div>
          </div>
        )}
        {canEdit && (
          <div className="a-card">
            <ImageField name="image_url" fileName="image_file" label="Category image" value={category.image_url || ""} />
          </div>
        )}
      </aside>
    </>
  );
}
