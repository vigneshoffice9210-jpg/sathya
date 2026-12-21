import SiteImage from "@/components/SiteImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/components/Icon";
import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/site/PageHero";
import ServiceCard from "@/components/site/ServiceCard";
import { CtaBanner } from "@/components/site/Sections";
import { getCategories, getCategory } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";

export const revalidate = 300;

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }) {
  const { category } = await params;
  const cat = await getCategory(category);
  if (!cat) return { title: "Service not found", robots: { index: false } };
  return {
    title: cat.meta_title || `${cat.name} Services`,
    description: cat.meta_description || cat.description,
    alternates: { canonical: cat.href },
    openGraph: { title: cat.meta_title || cat.name, description: cat.meta_description || cat.description, url: cat.href, images: cat.image_url ? [cat.image_url] : undefined },
  };
}

export default async function CategoryPage({ params }) {
  const { category } = await params;
  const [cat, categories] = await Promise.all([getCategory(category), getCategories()]);
  if (!cat) notFound();
  const others = categories.filter((c) => c.slug !== cat.slug);

  return (
    <>
      <PageHero
        eyebrow="Services"
        title={cat.name}
        lead={cat.description}
        crumbs={[{ label: "Services", href: "/services" }, { label: cat.name, href: cat.href }]}
      />

      <section className="section">
        <div className="container about__grid">
          <div className="about__media reveal" style={{ padding: 0 }}>
            <div className="about__img about__img--main">
              {cat.image_url && <SiteImage src={cat.image_url} alt={cat.name} fill preload sizes="(max-width: 1080px) 100vw, 560px" />}
            </div>
          </div>
          <div className="about__content">
            <span className="eyebrow reveal">Overview</span>
            <h2 className="section__title reveal" data-delay="100">{cat.name} that delivers results</h2>
            <p className="reveal" data-delay="150">{cat.intro}</p>
            <Link href={`/contact?service=${encodeURIComponent(cat.services[0]?.title || "")}`} className="btn btn--primary magnetic reveal" data-delay="200">
              Get a Free Quote
            </Link>
          </div>
        </div>
      </section>

      <section className="section services">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow reveal">What we offer</span>
            <h2 className="section__title reveal" data-delay="100">Our {cat.name.toLowerCase()} services</h2>
          </div>
          <div className="cards">
            {cat.services.map((s, i) => <ServiceCard key={s.slug} service={s} index={i} />)}
          </div>

          {others.length > 0 && (
            <div style={{ marginTop: 70, textAlign: "center" }}>
              <h2 className="reveal" style={{ fontSize: "1.4rem" }}>Explore our other services</h2>
              <div className="reveal" style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
                {others.map((o) => (
                  <Link key={o.slug} href={o.href} className="btn btn--ghost">
                    <Icon name={o.icon} /> {o.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <CtaBanner title={`Need ${cat.name.toLowerCase()}?`} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `${cat.name} services`,
          itemListElement: cat.services.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title, url: absoluteUrl(s.href) })),
        }}
      />
    </>
  );
}
