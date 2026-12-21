import SiteImage from "@/components/SiteImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/site/PageHero";
import ServiceCard from "@/components/site/ServiceCard";
import { CategoryLinks, CtaBanner } from "@/components/site/Sections";
import { getCategories, getService, getSettings } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";

export const revalidate = 300;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.flatMap((c) => c.services.map((s) => ({ category: c.slug, slug: s.slug })));
}

export async function generateMetadata({ params }) {
  const { category, slug } = await params;
  const found = await getService(category, slug);
  if (!found) return { title: "Service not found", robots: { index: false } };
  const { service, category: cat } = found;
  const title = service.meta_title || `${service.title} – ${cat.name}`;
  const description = service.meta_description || service.summary;
  const image = service.image_url || cat.image_url;
  return {
    title,
    description,
    alternates: { canonical: service.href },
    openGraph: { title, description, url: service.href, type: "article", images: image ? [image] : undefined },
  };
}

export default async function ServicePage({ params }) {
  const { category, slug } = await params;
  const [found, settings, categories] = await Promise.all([getService(category, slug), getSettings(), getCategories()]);
  if (!found) notFound();
  const { service, category: cat } = found;
  const image = service.image_url || cat.image_url;
  const related = cat.services.filter((s) => s.slug !== service.slug).slice(0, 3);
  const quoteHref = `/contact?service=${encodeURIComponent(service.title)}`;

  return (
    <>
      <PageHero
        eyebrow={cat.name}
        title={service.title}
        lead={service.summary}
        crumbs={[
          { label: "Services", href: "/services" },
          { label: cat.name, href: cat.href },
          { label: service.title, href: service.href },
        ]}
      />

      <section className="section">
        <div className="container detail">
          <article className="detail__body">
            {image && (
              <div className="detail__image reveal">
                <SiteImage src={image} alt={service.title} fill preload sizes="(max-width: 1080px) 100vw, 780px" />
              </div>
            )}
            {service.paragraphs.map((p, i) => (
              <p className="reveal" key={i}>{p}</p>
            ))}
            {service.featureList.length > 0 && (
              <>
                <h2 className="reveal">What&apos;s included</h2>
                <ul className="features-grid">
                  {service.featureList.map((f, i) => (
                    <li className="reveal" data-delay={i * 60} key={f}><Icon name="check" /> {f}</li>
                  ))}
                </ul>
              </>
            )}
            <div className="reveal" style={{ marginTop: 34, display: "flex", gap: 14, flexWrap: "wrap" }}>
              <Link href={quoteHref} className="btn btn--primary btn--lg magnetic">Get a quote for {service.title} <Icon name="arrow" size={18} /></Link>
            </div>
          </article>

          <aside className="sidebar">
            <div className="side-card">
              <h3>{cat.name}</h3>
              <nav className="side-links" aria-label={`${cat.name} services`}>
                {cat.services.map((s) => (
                  <Link key={s.slug} href={s.href} className={s.slug === service.slug ? "current" : undefined} aria-current={s.slug === service.slug ? "page" : undefined}>
                    {s.title} <Icon name="arrow" size={14} />
                  </Link>
                ))}
              </nav>
            </div>
            <div className="side-card side-card--cta">
              <h3>Have a project in mind?</h3>
              <p>Get a free consultation and a detailed quote within 24 hours.</p>
              <Link href={quoteHref} className="btn btn--white btn--block">Request a Quote</Link>
              <p style={{ marginTop: 16, marginBottom: 0 }}>
                Or call <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} style={{ color: "#fff", fontWeight: 700 }}>{settings.phone}</a>
              </p>
            </div>
          </aside>
        </div>
      </section>

      {related.length > 0 && (
        <section className="section services">
          <div className="container">
            <div className="section__head">
              <span className="eyebrow reveal">Related services</span>
              <h2 className="section__title reveal" data-delay="100">More {cat.name.toLowerCase()} services</h2>
            </div>
            <div className="cards">
              {related.map((s, i) => <ServiceCard key={s.slug} service={s} index={i} />)}
            </div>
            <p style={{ textAlign: "center", marginTop: 34 }}>
              <Link href={cat.href} className="link-arrow">View all {cat.name.toLowerCase()} services <Icon name="arrow" size={16} /></Link>
            </p>
          </div>
        </section>
      )}

      <section className="section">
        <CategoryLinks categories={categories} exclude={cat.slug} eyebrow="Explore more" title="Our other services" />
      </section>

      <CtaBanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: service.title,
          serviceType: cat.name,
          description: service.summary,
          url: absoluteUrl(service.href),
          ...(image ? { image } : {}),
          provider: { "@type": "Organization", name: "Sathya Infosystems", url: absoluteUrl("/") },
          areaServed: "IN",
        }}
      />
    </>
  );
}
