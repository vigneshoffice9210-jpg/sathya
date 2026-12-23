import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import AIcon from "@/components/admin/AIcon";
import { deleteCategoryAction, toggleServiceAction } from "@backend/actions/content-actions";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { query } from "@backend/lib/db";
import { timeAgo } from "@backend/lib/format";

export const metadata = { title: "Services" };

export default async function ServicesAdmin({ searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const sp = await searchParams;
  const canEdit = can(admin, "content");
  const canCats = can(admin, "categories");
  const q = String(sp.q || "").trim().toLowerCase();
  const status = ["live", "hidden", "noseo"].includes(sp.status) ? sp.status : "";
  const catFilter = Number.parseInt(sp.cat, 10) || 0;

  const [cats, all] = await Promise.all([
    query("SELECT * FROM service_categories ORDER BY sort_order, name"),
    query("SELECT id, category_id, slug, title, summary, image_url, is_published, sort_order, meta_title, meta_description, updated_at FROM services ORDER BY sort_order, title"),
  ]);
  const totals = {
    all: all.length,
    live: all.filter((s) => s.is_published).length,
    hidden: all.filter((s) => !s.is_published).length,
    noseo: all.filter((s) => !s.meta_title || !s.meta_description).length,
  };
  const services = all.filter(
    (s) =>
      (!q || s.title.toLowerCase().includes(q) || s.slug.includes(q)) &&
      (!catFilter || s.category_id === catFilter) &&
      (status !== "live" || s.is_published) &&
      (status !== "hidden" || !s.is_published) &&
      (status !== "noseo" || !s.meta_title || !s.meta_description)
  );
  const filtering = Boolean(q || status || catFilter);
  const chip = (key, label, n) => {
    const params = new URLSearchParams({ ...(q && { q }), ...(catFilter && { cat: catFilter }), ...(key && { status: key }) });
    return (
      <Link href={`/adminportal/services${params.size ? `?${params}` : ""}`} className={status === key ? "active" : undefined}>
        {label} <span className="a-chips__n">{n}</span>
      </Link>
    );
  };

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Services</h1>
          <p className="a-muted">Every service has its own page on the website. Changes go live as soon as you save.</p>
        </div>
        <div className="a-row">
          {canCats && <Link href="/adminportal/categories/new" className="a-btn a-btn--ghost"><AIcon name="plus" size={16} /> New category</Link>}
          {canEdit && <Link href="/adminportal/services/new" className="a-btn a-btn--primary"><AIcon name="plus" size={16} /> New service</Link>}
        </div>
      </div>
      {sp.saved && <div className="a-alert a-alert--ok">“{sp.saved}” saved.</div>}
      {sp.deleted && <div className="a-alert a-alert--ok">Deleted.</div>}
      {sp.error === "category-not-empty" && <div className="a-alert a-alert--err">Move or delete the services in that category first.</div>}

      <div className="a-filterbar">
        <div className="a-chips">
          {chip("", "All", totals.all)}
          {chip("live", "Live", totals.live)}
          {chip("hidden", "Hidden", totals.hidden)}
          {chip("noseo", "Missing SEO", totals.noseo)}
        </div>
        <form className="a-search" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <select name="cat" defaultValue={catFilter || ""} aria-label="Category">
            <option value="">All categories</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="a-search__box">
            <AIcon name="search" size={16} />
            <input type="search" name="q" defaultValue={sp.q || ""} placeholder="Search services…" aria-label="Search services" />
          </div>
          <button className="a-btn a-btn--ghost" type="submit">Filter</button>
          {filtering && <Link href="/adminportal/services" className="a-link">Clear</Link>}
        </form>
      </div>

      {filtering && services.length === 0 && (
        <div className="a-card a-empty-state"><AIcon name="search" size={28} /><p>No services match. <Link href="/adminportal/services">Show all services</Link></p></div>
      )}

      {cats.map((c) => {
        const list = services.filter((s) => s.category_id === c.id);
        if (filtering && list.length === 0) return null;
        return (
          <section className="a-card a-card--flush" key={c.id}>
            <div className="a-card__head a-card__head--pad">
              <div className="a-cathead">
                {c.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image_url} alt="" className="a-thumb a-thumb--lg" />
                )}
                <div>
                  <h2>{c.name}</h2>
                  <span className="a-muted a-small">/services/{c.slug} · {all.filter((s) => s.category_id === c.id).length} services</span>
                </div>
              </div>
              <div className="a-row">
                <a href={`/services/${c.slug}`} target="_blank" rel="noopener" className="a-btn a-btn--ghost a-btn--sm"><AIcon name="eye" size={15} /> View</a>
                <Link href={`/adminportal/categories/${c.id}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="pen" size={15} /> {canCats ? "Edit category" : "Edit SEO"}</Link>
                {canCats && list.length === 0 && !filtering && (
                  <form action={deleteCategoryAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <ConfirmButton className="a-btn a-btn--danger a-btn--sm" confirm={`Delete the empty category “${c.name}”?`}>Delete</ConfirmButton>
                  </form>
                )}
              </div>
            </div>
            {list.length === 0 ? (
              <p className="a-empty">No services in this category yet. {canEdit && <Link href="/adminportal/services/new">Add one</Link>}</p>
            ) : (
              <ul className="a-svc">
                {list.map((s) => {
                  const seoOk = s.meta_title && s.meta_description;
                  return (
                    <li key={s.id} className={`a-svc__row${s.is_published ? "" : " is-hidden"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image_url || c.image_url || "/icon.png"} alt="" className="a-thumb" loading="lazy" />
                      <div className="a-svc__main">
                        <Link href={`/adminportal/services/${s.id}`} className="a-strong-link">{s.title}</Link>
                        <p className="a-svc__summary">{s.summary}</p>
                        <div className="a-svc__meta">
                          <span>/services/{c.slug}/{s.slug}</span>
                          <span className={`a-pill ${seoOk ? "a-pill--ok" : "a-pill--warn"}`}>{seoOk ? "SEO ready" : "SEO missing"}</span>
                          <span>Updated {timeAgo(s.updated_at)}</span>
                        </div>
                      </div>
                      <div className="a-svc__side">
                        {canEdit ? (
                          <form action={toggleServiceAction}>
                            <input type="hidden" name="id" value={s.id} />
                            <button type="submit" className={`a-toggle${s.is_published ? " on" : ""}`} aria-pressed={!!s.is_published}
                              title={s.is_published ? "Live – click to hide from the website" : "Hidden – click to publish"}>
                              <span className="a-toggle__knob" aria-hidden="true" />
                              {s.is_published ? "Live" : "Hidden"}
                            </button>
                          </form>
                        ) : (
                          <span className={`a-pill ${s.is_published ? "a-pill--ok" : ""}`}>{s.is_published ? "Live" : "Hidden"}</span>
                        )}
                        <div className="a-row">
                          <Link href={`/adminportal/services/${s.id}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="pen" size={15} /> {canEdit ? "Edit" : "Edit SEO"}</Link>
                          {s.is_published ? (
                            <a href={`/services/${c.slug}/${s.slug}`} target="_blank" rel="noopener" className="a-iconbtn" title="View on website" aria-label={`View ${s.title} on the website`}><AIcon name="external" size={15} /></a>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
