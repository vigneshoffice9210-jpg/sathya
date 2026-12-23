import Link from "next/link";
import AIcon from "@/components/admin/AIcon";
import { requireAdmin } from "@backend/lib/auth";
import { query } from "@backend/lib/db";
import { fmtDate, timeAgo } from "@backend/lib/format";

export const metadata = { title: "Blog posts" };

const PER_PAGE = 20;

export default async function BlogAdmin({ searchParams }) {
  await requireAdmin({ perm: "blog" });
  const sp = await searchParams;
  const status = ["published", "draft", "scheduled"].includes(sp.status) ? sp.status : "";
  const q = String(sp.q || "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page, 10) || 1);

  const where = [];
  const params = [];
  if (status === "published") where.push("p.status = 'published' AND p.published_at <= UTC_TIMESTAMP()");
  if (status === "scheduled") where.push("p.status = 'published' AND p.published_at > UTC_TIMESTAMP()");
  if (status === "draft") where.push("p.status = 'draft'");
  if (q) { where.push("(p.title LIKE ? OR p.category LIKE ? OR p.tags LIKE ?)"); const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`; params.push(like, like, like); }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [posts, [counts], [{ total }]] = await Promise.all([
    query(
      `SELECT p.id, p.slug, p.title, p.category, p.cover_image, p.status, p.published_at, p.updated_at, p.meta_title, p.meta_description, a.name AS author_name
       FROM blog_posts p LEFT JOIN admins a ON a.id = p.author_id ${whereSql}
       ORDER BY COALESCE(p.published_at, p.updated_at) DESC, p.id DESC LIMIT ? OFFSET ?`,
      [...params, PER_PAGE, (page - 1) * PER_PAGE]
    ),
    query(`SELECT COUNT(*) AS total,
             SUM(status = 'published' AND published_at <= UTC_TIMESTAMP()) AS published,
             SUM(status = 'published' AND published_at > UTC_TIMESTAMP()) AS scheduled,
             SUM(status = 'draft') AS draft FROM blog_posts`),
    query(`SELECT COUNT(*) AS total FROM blog_posts p ${whereSql}`, params),
  ]);
  const pages = Math.max(1, Math.ceil(Number(total) / PER_PAGE));
  const link = (over) => {
    const p = new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...over });
    return `/adminportal/blog${p.size ? `?${p}` : ""}`;
  };
  const stateOf = (p) =>
    p.status === "draft" ? ["Draft", ""] : new Date(p.published_at) > new Date() ? ["Scheduled", "a-pill--warn"] : ["Published", "a-pill--ok"];

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Blog posts</h1>
          <p className="a-muted">Helpful articles bring visitors from Google and show customers you know your stuff.</p>
        </div>
        <Link href="/adminportal/blog/new" className="a-btn a-btn--primary"><AIcon name="plus" size={16} /> Write a post</Link>
      </div>
      {sp.deleted && <div className="a-alert a-alert--ok">Post deleted.</div>}

      <div className="a-filterbar">
        <div className="a-chips">
          <Link href={link({ status: "" })} className={!status ? "active" : undefined}>All <span className="a-chips__n">{Number(counts.total)}</span></Link>
          <Link href={link({ status: "published" })} className={status === "published" ? "active" : undefined}>Published <span className="a-chips__n">{Number(counts.published || 0)}</span></Link>
          <Link href={link({ status: "scheduled" })} className={status === "scheduled" ? "active" : undefined}>Scheduled <span className="a-chips__n">{Number(counts.scheduled || 0)}</span></Link>
          <Link href={link({ status: "draft" })} className={status === "draft" ? "active" : undefined}>Drafts <span className="a-chips__n">{Number(counts.draft || 0)}</span></Link>
        </div>
        <form className="a-search" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="a-search__box">
            <AIcon name="search" size={16} />
            <input type="search" name="q" defaultValue={q} placeholder="Search title, category or tag…" aria-label="Search posts" />
          </div>
          <button className="a-btn a-btn--ghost" type="submit">Search</button>
        </form>
      </div>

      {posts.length === 0 ? (
        <div className="a-card a-empty-state">
          <AIcon name="pen" size={30} />
          <p>{q || status ? "No posts match." : "No blog posts yet."}</p>
          <Link href="/adminportal/blog/new" className="a-btn a-btn--primary">Write your first post</Link>
        </div>
      ) : (
        <section className="a-card a-card--flush">
          <ul className="a-svc">
            {posts.map((p) => {
              const [label, tone] = stateOf(p);
              const seoOk = p.meta_title && p.meta_description;
              return (
                <li key={p.id} className="a-svc__row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.cover_image || "/icon.png"} alt="" className="a-thumb a-thumb--wide" loading="lazy" />
                  <div className="a-svc__main">
                    <Link href={`/adminportal/blog/${p.id}`} className="a-strong-link">{p.title}</Link>
                    <div className="a-svc__meta">
                      <span className={`a-pill ${tone}`}>{label}</span>
                      <span>{p.category}</span>
                      <span>{p.author_name || "Team"}</span>
                      <span>{p.status === "draft" ? `Edited ${timeAgo(p.updated_at)}` : fmtDate(p.published_at)}</span>
                      {!seoOk && <span className="a-pill a-pill--warn">SEO missing</span>}
                    </div>
                  </div>
                  <div className="a-svc__side">
                    <div className="a-row">
                      <Link href={`/adminportal/blog/${p.id}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="pen" size={15} /> Edit</Link>
                      {label === "Published" && (
                        <a href={`/blog/${p.slug}`} target="_blank" rel="noopener" className="a-iconbtn" title="View on website" aria-label={`View ${p.title} on the website`}><AIcon name="external" size={15} /></a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {pages > 1 && (
        <nav className="a-pager" aria-label="Pages">
          {page > 1 ? <Link href={link({ page: page - 1 })} className="a-btn a-btn--ghost">← Newer</Link> : <span />}
          <span className="a-muted a-small">Page {page} of {pages}</span>
          {page < pages ? <Link href={link({ page: page + 1 })} className="a-btn a-btn--ghost">Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
