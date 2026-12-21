import SiteImage from "@/components/SiteImage";
import Link from "next/link";
import Icon from "@/components/Icon";
import PageHero from "@/components/site/PageHero";
import ServiceCard from "@/components/site/ServiceCard";
import { CtaBanner } from "@/components/site/Sections";
import { getCategories, getPage, pageMetadata } from "@backend/lib/data";

export const revalidate = 300;

export async function generateMetadata() {
  return pageMetadata("services");
}

export default async function ServicesPage() {
  const page = await getPage("services");
  const categories = await getCategories();
  return (
    <>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: "Services", href: "/services" }]}
      />
      <section className="section services">
        <div className="container">
          {categories.map((cat, idx) => (
            <div className="cat-section" id={cat.slug} key={cat.slug}>
              <div className="tab-panel__intro reveal">
                <div className="imgwrap">
                  {cat.image_url && <SiteImage src={cat.image_url} alt={cat.name} fill preload={idx === 0} sizes="(max-width: 1080px) 100vw, 360px" />}
                </div>
                <div>
                  <h2 style={{ color: "#fff", fontSize: "1.8rem" }}>{cat.name}</h2>
                  <p>{cat.description}</p>
                  <p style={{ marginTop: 16 }}>
                    <Link href={cat.href} className="link-arrow" style={{ color: "#9fd0f7" }}>
                      Explore {cat.name} <Icon name="arrow" size={16} />
                    </Link>
                  </p>
                </div>
              </div>
              <div className="cards">
                {cat.services.map((s, i) => <ServiceCard key={s.slug} service={s} index={i} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
      <CtaBanner />
    </>
  );
}
