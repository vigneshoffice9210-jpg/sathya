import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { DEFAULT_PAGES } from "@backend/lib/defaults";
import { timeAgo } from "@backend/lib/format";

export const metadata = { title: "Pages" };

export default async function PagesAdmin() {
  await requireAdmin({ perm: "seo" });
  const [rows, revs] = await Promise.all([
    query("SELECT page_key, title, meta_title, meta_description, updated_at FROM pages"),
    query("SELECT entity_id, COUNT(*) AS n FROM content_revisions WHERE entity_type = 'page' GROUP BY entity_id"),
  ]);
  const byKey = new Map(rows.map((r) => [r.page_key, r]));
  const revCount = new Map(revs.map((r) => [r.entity_id, Number(r.n)]));

  return (
    <>
      <div className="a-head">
        <h1>Pages</h1>
        <p className="a-muted">Edit the heading, intro text and Google title/description of each main page. Every change is saved as a version you can restore.</p>
      </div>
      <div className="a-pages">
        {Object.entries(DEFAULT_PAGES).map(([key, def]) => {
          const row = byKey.get(key) || {};
          const title = (def.fields || ["title"]).includes("title") ? row.title || def.title : "Animated headline (fixed)";
          return (
            <Link href={`/admin/pages/${key}`} className="a-pagecard" key={key}>
              <span className="a-pagecard__icon"><AIcon name="layout" size={20} /></span>
              <span className="a-pagecard__body">
                <strong>{def.label}</strong>
                <span className="a-muted a-small">{def.path}</span>
                <span className="a-pagecard__title">{title}</span>
                <span className="a-svc__meta">
                  <span className={`a-pill ${row.meta_title && row.meta_description ? "a-pill--ok" : "a-pill--warn"}`}>
                    {row.meta_title && row.meta_description ? "SEO ready" : "Default SEO"}
                  </span>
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
        Service and category pages are edited under <Link href="/admin/services">Services</Link>; blog articles under <Link href="/admin/blog">Blog posts</Link>.
      </p>
    </>
  );
}
