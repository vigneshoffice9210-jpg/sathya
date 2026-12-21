import { DirtyNote, FormSubmit } from "./ActionForm";
import ImageField from "./ImageField";
import RichEditor from "./RichEditor";
import SeoFields from "./SeoFields";
import { dateToIstInput, } from "@backend/lib/form";
import { fmtDateTime } from "@backend/lib/format";

/** Blog post editor: writing area on the left; publishing, category, cover and SEO on the right. */
export default function PostFields({ post = {}, categories = [] }) {
  const isNew = !post.id;
  const published = post.status === "published";
  const scheduled = published && post.published_at && new Date(post.published_at) > new Date();
  const viewUrl = published && !scheduled && post.slug ? `/blog/${post.slug}` : null;

  return (
    <>
      {post.id && <input type="hidden" name="id" value={post.id} />}
      <div className="a-editor__main">
        <div className="a-card">
          <div className="a-field">
            <label htmlFor="title">Title *</label>
            <input id="title" name="title" required maxLength={200} defaultValue={post.title || ""} className="a-input--lg" placeholder="e.g. 5 signs your business needs a new website" />
          </div>
          <div className="a-field">
            <label htmlFor="excerpt">Excerpt</label>
            <textarea id="excerpt" name="excerpt" rows={2} maxLength={500} defaultValue={post.excerpt || ""} placeholder="One or two sentences that make people want to read on." />
            <small className="a-hint">Shown on the blog page and used in Google if no meta description is set.</small>
          </div>
          <div className="a-field">
            <label htmlFor="content">Content</label>
            <RichEditor name="content" defaultValue={post.content || ""} />
          </div>
        </div>
        <SeoFields
          title={post.meta_title}
          description={post.meta_description}
          fallbackTitle={post.title}
          fallbackDescription={post.excerpt}
          path={post.slug ? `/blog/${post.slug}` : "/blog"}
        />
      </div>

      <aside className="a-editor__side">
        <div className="a-card a-publish">
          <h3>Publish</h3>
          <p className="a-small">
            Status:{" "}
            <strong className={published ? "a-text-ok" : ""}>
              {scheduled ? `Scheduled for ${fmtDateTime(post.published_at)}` : published ? "Published" : isNew ? "New draft" : "Draft"}
            </strong>
          </p>
          <div className="a-field">
            <label htmlFor="published_at">Publish date &amp; time (IST)</label>
            <input id="published_at" name="published_at" type="datetime-local" defaultValue={dateToIstInput(post.published_at)} />
            <small className="a-hint">Leave empty to publish now. Pick a future time to schedule.</small>
          </div>
          {/* The "keep current status" button comes first in the markup, because pressing Enter in a field
              uses the first button – so Enter never publishes or unpublishes by accident. */}
          <div className={`a-publish__actions a-publish__actions--split${published ? " is-reversed" : ""}`}>
            <FormSubmit className={`a-btn ${published ? "a-btn--primary" : "a-btn--ghost"}`} name="status" value={published ? "published" : "draft"} pendingText="Saving…">{published ? "Update" : "Save draft"}</FormSubmit>
            <FormSubmit className={`a-btn ${published ? "a-btn--ghost" : "a-btn--primary"}`} name="status" value={published ? "draft" : "published"} pendingText="Saving…">{published ? "Unpublish" : "Publish"}</FormSubmit>
          </div>
          <DirtyNote />
          {!isNew && (
            <dl className="a-publish__meta">
              <dt>Author</dt><dd>{post.author_name || "—"}</dd>
              <dt>Last saved</dt><dd>{fmtDateTime(post.updated_at)}</dd>
              {viewUrl && <><dt>Post</dt><dd><a href={viewUrl} target="_blank" rel="noopener">View on website ↗</a></dd></>}
            </dl>
          )}
        </div>

        <div className="a-card">
          <h3>Organise</h3>
          <div className="a-field">
            <label htmlFor="category">Category</label>
            <input id="category" name="category" list="post-categories" maxLength={80} defaultValue={post.category || ""} placeholder="e.g. Web Development" />
            <datalist id="post-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="a-field">
            <label htmlFor="tags">Tags</label>
            <input id="tags" name="tags" maxLength={300} defaultValue={post.tags || ""} placeholder="seo, websites, tips" />
            <small className="a-hint">Separate with commas.</small>
          </div>
          <div className="a-field">
            <label htmlFor="slug">URL slug</label>
            <input id="slug" name="slug" maxLength={160} defaultValue={post.slug || ""} placeholder="made from the title" />
            <small className="a-hint">The post address: /blog/<em>your-slug</em></small>
          </div>
        </div>

        <div className="a-card">
          <ImageField name="cover_image" fileName="cover_file" label="Cover image" value={post.cover_image || ""} previewClass="a-imgfield__preview--wide" />
        </div>
      </aside>
    </>
  );
}
