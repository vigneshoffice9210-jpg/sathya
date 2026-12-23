import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/site/PageHero";
import PostCard from "@/components/site/PostCard";
import { CtaBanner, SectionHead } from "@/components/site/Sections";
import { getCategories, getPost, getPublishedPosts, getSettings } from "@backend/lib/data";
import { fmtDate } from "@backend/lib/format";
import { RichText, readingMinutes, tableOfContents } from "@backend/lib/richtext";
import EmbeddedForm from "@/components/site/EmbeddedForm";
import { absoluteUrl } from "@backend/lib/site";
import { slugify } from "@backend/lib/validation";

export const revalidate = 300;

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Article not found", robots: { index: false } };
  const title = post.meta_title || post.title;
  const description = post.meta_description || post.excerpt;
  return {
    title,
    description,
    alternates: { canonical: post.href },
    openGraph: {
      type: "article",
      title,
      description,
      url: post.href,
      publishedTime: new Date(post.published_at).toISOString(),
      modifiedTime: post.updated_at ? new Date(post.updated_at).toISOString() : undefined,
      section: post.category,
      tags: post.tagList,
      images: post.cover_image ? [post.cover_image] : undefined,
    },
  };
}

export default async function BlogPost({ params }) {
  const { slug } = await params;
  const [post, posts, categories, settings] = await Promise.all([getPost(slug), getPublishedPosts(), getCategories(), getSettings()]);
  if (!post) notFound();

  const toc = tableOfContents(post.content);
  const others = posts.filter((p) => p.slug !== post.slug);
  const related = [...others.filter((p) => p.category === post.category), ...others.filter((p) => p.category !== post.category)].slice(0, 3);
  const idx = posts.findIndex((p) => p.slug === post.slug);
  const newer = posts[idx - 1];
  const older = posts[idx + 1];

  return (
    <>
      <PageHero
        eyebrow={post.category}
        title={post.title}
        lead={post.excerpt}
        crumbs={[{ label: "Blog", href: "/blog" }, { label: post.title, href: post.href }]}
      />

      <section className="section">
        <div className="container article">
          <article className="article__main">
            <p className="article__meta">
              <span>By <strong>{post.author || `${settings.site_name} team`}</strong></span>
              <span aria-hidden="true">·</span>
              <time dateTime={new Date(post.published_at).toISOString()}>{fmtDate(post.published_at)}</time>
              <span aria-hidden="true">·</span>
              <span>{readingMinutes(post.content)} min read</span>
            </p>
            {post.cover_image && (
              <figure className="article__cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.cover_image} alt={post.title} fetchPriority="high" />
              </figure>
            )}
            <RichText source={post.content} className="prose" renderForm={(slug) => <EmbeddedForm slug={slug} />} />

            {post.tagList.length > 0 && (
              <ul className="article__tags" aria-label="Tags">
                {post.tagList.map((t) => <li key={t}>#{t}</li>)}
              </ul>
            )}

            <nav className="article__nav" aria-label="More articles">
              {older ? (
                <Link href={older.href} rel="prev"><small>← Previous article</small><span>{older.title}</span></Link>
              ) : <span />}
              {newer ? (
                <Link href={newer.href} rel="next" className="article__nav--next"><small>Next article →</small><span>{newer.title}</span></Link>
              ) : <span />}
            </nav>
          </article>

          <aside className="article__side sidebar">
            {toc.length > 1 && (
              <nav className="side-card" aria-label="On this page">
                <h3>On this page</h3>
                <ol className="toc">
                  {toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}
                </ol>
              </nav>
            )}
            <div className="side-card side-card--cta">
              <h3>Need help with your project?</h3>
              <p>Get a free consultation and a clear quote within one business day.</p>
              <Link href="/contact" className="btn btn--primary btn--block">Get a Free Quote</Link>
              <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className="sidebar-phone"><Icon name="phone" size={16} /> {settings.phone}</a>
            </div>
            <nav className="side-card" aria-label="Our services">
              <h3>Our services</h3>
              <ul className="side-links">
                {categories.map((c) => <li key={c.slug}><Link href={c.href}>{c.name}</Link></li>)}
              </ul>
              <h3 style={{ marginTop: 18 }}>Categories</h3>
              <ul className="side-links">
                {[...new Set(posts.map((p) => p.category))].map((c) => (
                  <li key={c}><Link href={`/blog?category=${slugify(c)}`}>{c}</Link></li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section services">
          <div className="container">
            <SectionHead eyebrow="Keep reading" title="Related articles" />
            <div className="post-grid">
              {related.map((p, i) => <PostCard key={p.slug} post={p} index={i} />)}
            </div>
          </div>
        </section>
      )}

      <CtaBanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.meta_description || post.excerpt,
          image: post.cover_image ? [post.cover_image] : undefined,
          datePublished: new Date(post.published_at).toISOString(),
          dateModified: new Date(post.updated_at || post.published_at).toISOString(),
          author: { "@type": "Organization", name: settings.site_name },
          publisher: { "@type": "Organization", name: settings.site_name, logo: { "@type": "ImageObject", url: /^https?:/.test(settings.logo_url) ? settings.logo_url : absoluteUrl(settings.logo_url) } },
          mainEntityOfPage: absoluteUrl(post.href),
          articleSection: post.category,
          keywords: post.tagList.join(", ") || undefined,
          wordCount: (post.content || "").split(/\s+/).filter(Boolean).length,
        }}
      />
    </>
  );
}
