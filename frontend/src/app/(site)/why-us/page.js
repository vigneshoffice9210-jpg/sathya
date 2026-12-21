import PageHero from "@/components/site/PageHero";
import Link from "next/link";
import { CategoryLinks, CtaBanner, ProcessTimeline, SectionHead, StatsStrip, WhyBlock } from "@/components/site/Sections";
import Icon from "@/components/Icon";
import { getCategories, getSettings, getPage, pageMetadata } from "@backend/lib/data";

export const revalidate = 300;

export async function generateMetadata() {
  return pageMetadata("why-us");
}

const REASONS = [
  ["check", "Fixed, transparent quotes", "You know the full cost before work begins – no hidden charges or surprise invoices."],
  ["bolt", "Built for speed", "Optimised code, images and hosting so your pages load fast and rank better."],
  ["shield", "Security first", "SSL, secure coding practices, regular updates and backups as standard."],
  ["chart", "SEO-ready by default", "Clean structure, metadata and structured data built into every website."],
  ["mobile", "Mobile-first design", "Every screen designed and tested for phones before desktops."],
  ["headset", "Support that answers", "A dedicated project manager and a team that responds when you need help."],
];

export default async function WhyUsPage() {
  const page = await getPage("why-us");
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  return (
    <>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: "Why Us", href: "/why-us" }]}
      />

      <section className="section why">
        <WhyBlock more={false} />
      </section>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="Our promise" title="What you can expect from us" />
          <div className="values">
            {REASONS.map(([icon, title, text], i) => (
              <div className="value reveal" data-delay={(i % 3) * 100} key={title}>
                <div className="feature__icon"><Icon name={icon} size={26} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <StatsStrip settings={settings} />

      <section className="section process">
        <div className="container">
          <SectionHead eyebrow="How we work" title="A simple, proven process" />
          <ProcessTimeline />
          <p style={{ textAlign: "center", marginTop: 40 }}>
            <Link href="/process" className="link-arrow">See each step in detail</Link>
          </p>
        </div>
      </section>

      <section className="section services">
        <CategoryLinks categories={categories} />
      </section>

      <CtaBanner />
    </>
  );
}
