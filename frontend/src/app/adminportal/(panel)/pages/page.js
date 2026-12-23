import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { DEFAULT_PAGES } from "@backend/lib/defaults";
import { timeAgo } from "@backend/lib/format";
import { readMenus } from "@backend/lib/menus";
import { can } from "@backend/lib/permissions";

/** Main-menu status pill for a page address. */
function MenuPill({ item }) {
  if (!item) return <span className="a-pill">Not in menu</span>;
  return item.show ? <span className="a-pill a-pill--on">In main menu</span> : <span className="a-pill">In menu (hidden)</span>;
}

export const metadata = { title: "Pages" };

export default async function PagesAdmin({ searchParams }) {
  const admin = await requireAdmin({ perm: "seo" });
  const sp = await searchParams;
  const [rows, revs, custom, menus] = await Promise.all([
    query("SELECT page_key, title, meta_title, meta_description, updated_at FROM pages"),
    query("SELECT entity_id, COUNT(*) AS n FROM content_revisions WHERE entity_type = 'page' GROUP BY entity_id"),
    query("SELECT id, slug, title, is_published, meta_title, meta_description, updated_at FROM custom_pages ORDER BY title"),
    readMenus(),
  ]);
  const inMenu = new Map(menus.header_menu.map((i) => [i.href, i]));
  const canCreate = can(admin, "content");
  const byKey = new Map(rows.map((r) => [r.page_key, r]));
  const revCount = new Map(revs.map((r) => [r.entity_id, Number(r.n)]));

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Pages</h1>
          <p className="a-muted">Edit your main pages, or create new ones. New pages only appear in the menu if you choose to (tick “Show in the main menu”, or use <Link href="/adminportal/menus">Menus</Link>).</p>
        </div>
        {canCreate && <Link href="/adminportal/pages/new" className="a-btn a-btn--primary"><AIcon name="plus" size={16} /> New page</Link>}
      </div>
      {sp.deleted && <div className="a-alert a-alert--ok">Page deleted, and its menu links removed.</div>}

      <h2 className="a-section-title">Your pages</h2>
      {custom.length === 0 ? (
        <div className="a-card a-empty-sm">
          <p className="a-muted">No pages of your own yet. Create pages like Pricing, Careers or Privacy policy.</p>
          {canCreate && <Link href="/adminportal/pages/new" className="a-btn a-btn--ghost a-btn--sm"><AIcon name="plus" size={14} /> Create your first page</Link>}
        </div>
      ) : (
        <div className="a-pages">
          {custom.map((p) => (
            <Link href={`/adminportal/pages/custom/${p.id}`} className="a-pagecard" key={p.id}>
              <span className="a-pagecard__icon"><AIcon name="file" size={20} /></span>
              <span className="a-pagecard__body">
                <strong>{p.title}</strong>
                <span className="a-muted a-small">/{p.slug}</span>
                <span className="a-svc__meta">
                  <span className={`a-pill ${p.is_published ? "a-pill--ok" : "a-pill--warn"}`}>{p.is_published ? "Published" : "Draft"}</span>
                  <MenuPill item={inMenu.get(`/${p.slug}`)} />
                  <span>Updated {timeAgo(p.updated_at)}</span>
                </span>
              </span>
              <AIcon name="pen" size={16} />
            </Link>
          ))}
        </div>
      )}

      <h2 className="a-section-title">Main pages</h2>
      <div className="a-pages">
        {Object.entries(DEFAULT_PAGES).map(([key, def]) => {
          const row = byKey.get(key) || {};
          const title = (def.fields || ["title"]).includes("title") ? row.title || def.title : "Animated headline (fixed)";
          return (
            <Link href={`/adminportal/pages/${key}`} className="a-pagecard" key={key}>
              <span className="a-pagecard__icon"><AIcon name="layout" size={20} /></span>
              <span className="a-pagecard__body">
                <strong>{def.label}</strong>
                <span className="a-muted a-small">{def.path}</span>
                <span className="a-pagecard__title">{title}</span>
                <span className="a-svc__meta">
                  <span className={`a-pill ${row.meta_title && row.meta_description ? "a-pill--ok" : "a-pill--warn"}`}>
                    {row.meta_title && row.meta_description ? "SEO ready" : "Default SEO"}
                  </span>
                  <MenuPill item={inMenu.get(def.path)} />
                  <span>{row.updated_at ? `Updated ${timeAgo(row.updated_at)}` : "Not edited yet"}</span>
                  {revCount.get(key) ? <span>{revCount.get(key)} versions</span> : null}
                </span>
              </span>
              <AIcon name="pen" size={16} />
            </Link>
          );
        })}
      </div>
      <p className="a-muted a-small" style={{ marginTop: 16 }}>
        Service and category pages are edited under <Link href="/adminportal/services">Services</Link>; blog articles under <Link href="/adminportal/blog">Blog posts</Link>.
      </p>
    </>
  );
}
