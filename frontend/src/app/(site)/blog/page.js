import Link from "next/link";
import PageHero from "@/components/site/PageHero";
import PostCard from "@/components/site/PostCard";
import JsonLd from "@/components/JsonLd";
import { CategoryLinks, CtaBanner } from "@/components/site/Sections";
import { getCategories, getPage, getPublishedPosts, pageMetadata } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";
import { slugify } from "@backend/lib/validation";

export const revalidate = 300;
const PER_PAGE = 9;

export async function generateMetadata({ searchParams }) {
  const { category, page } = await searchParams;
  const base = await pageMetadata("blog");
  // Filtered / paged views point search engines at the main blog page
  if (category || (page && page !== "1")) return { ...base, robots: { index: false, follow: true } };
  return base;
}

export default async function BlogPage({ searchParams }) {
  const sp = await searchParams;
  const [hero, posts, categories] = await Promise.all([getPage("blog"), getPublishedPosts(), getCategories()]);
  const cats = [...new Set(posts.map((p) => p.category))];
  const activeCat = cats.find((c) => slugify(c) === sp.category) || null;
  const filtered = activeCat ? posts.filter((p) => p.category === activeCat) : posts;
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const pageNo = Math.min(pages, Math.max(1, Number.parseInt(sp.page, 10) || 1));
  const shown = filtered.slice((pageNo - 1) * PER_PAGE, pageNo * PER_PAGE);
  const href = (over) => {
    const q = new URLSearchParams({ ...(activeCat && { category: slugify(activeCat) }), ...over });
    for (const [k, v] of [...q]) if (!v || (k === "page" && v === "1")) q.delete(k);
    return `/blog${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} lead={hero.lead} crumbs={[{ label: "Blog", href: "/blog" }]} />

      <section className="section">
        <div className="container">
          {cats.length > 1 && (
            <nav className="blog-filter" aria-label="Blog categories">
              <Link href="/blog" className={!activeCat ? "active" : undefined} aria-current={!activeCat ? "page" : undefined}>All articles</Link>
              {cats.map((c) => (
                <Link key={c} href={`/blog?category=${slugify(c)}`} className={activeCat === c ? "active" : undefined} aria-current={activeCat === c ? "page" : undefined}>{c}</Link>
              ))}
            </nav>
          )}

          {shown.length === 0 ? (
            <p className="blog-empty">New articles are on the way. In the meantime, <Link href="/services">explore our services</Link>.</p>
          ) : (
            <div className="post-grid">
              {shown.map((p, i) => <PostCard key={p.slug} post={p} index={i} eager={i < 3} />)}
            </div>
          )}

          {pages > 1 && (
            <nav className="blog-pager" aria-label="Blog pages">
              {pageNo > 1 ? <Link href={href({ page: String(pageNo - 1) })} rel="prev" className="btn btn--ghost">← Newer articles</Link> : <span />}
              <span>Page {pageNo} of {pages}</span>
              {pageNo < pages ? <Link href={href({ page: String(pageNo + 1) })} rel="next" className="btn btn--ghost">Older articles →</Link> : <span />}
            </nav>
          )}
        </div>
      </section>

      <section className="section services">
        <CategoryLinks categories={categories} eyebrow="Ready to put this into practice?" title="Services that can help" />
      </section>

      <CtaBanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: hero.title,
          url: absoluteUrl("/blog"),
          blogPost: posts.slice(0, 10).map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            url: absoluteUrl(p.href),
            datePublished: new Date(p.published_at).toISOString(),
          })),
        }}
      />
    </>
  );
}
