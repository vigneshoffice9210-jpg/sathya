import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/site/PageHero";
import Link from "next/link";
import { CategoryLinks, CtaBanner, PROCESS_STEPS, SectionHead } from "@/components/site/Sections";
import { getCategories, getPage, pageMetadata } from "@backend/lib/data";

export async function generateMetadata() {
  return pageMetadata("process");
}

const FAQS = [
  ["How long does it take to build a website?", "A static business website usually takes 1–2 weeks, a dynamic or CMS website 3–6 weeks, and an e-commerce store or custom application 6–12 weeks depending on features. You get a clear timeline in your proposal."],
  ["How much does a website or app cost?", "Pricing depends on scope. After a free discovery call we send a fixed quote with no hidden charges, and we offer packages for startups as well as larger businesses."],
  ["Will my website work on mobile phones?", "Yes. Every website we build is fully responsive and tested on phones, tablets and desktops, and is optimised for speed and SEO."],
  ["Can I update the website myself?", "Yes. Dynamic, CMS, WordPress and e-commerce websites come with an easy admin panel, and we train your team to use it."],
  ["Do you provide support after launch?", "Yes. We offer support and maintenance plans covering updates, backups, security monitoring and small changes, plus marketing services to keep growing your traffic."],
  ["Do you publish apps to the App Store and Play Store?", "Yes. We prepare store listings, handle submission and review, and support you through updates after launch."],
];

export const revalidate = 300;

export default async function ProcessPage() {
  const page = await getPage("process");
  const categories = await getCategories();
  return (
    <>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: "Process", href: "/process" }]}
      />

      <section className="section">
        <div className="container" style={{ maxWidth: 960 }}>
          <div className="steps">
            {PROCESS_STEPS.map((s, i) => (
              <div className="step reveal" data-delay={i * 80} key={s.title}>
                <div className="step__num">{String(i + 1).padStart(2, "0")}</div>
                <div>
                  <h2 style={{ fontSize: "1.35rem" }}>{s.title}</h2>
                  <p style={{ margin: 0 }}>{s.long}</p>
                  <ul>{s.tags.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section services">
        <div className="container">
          <SectionHead eyebrow="FAQ" title="Frequently asked questions" />
          <div className="faq">
            {FAQS.map(([q, a], i) => (
              <details className="reveal" data-delay={i * 60} key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <CategoryLinks categories={categories} eyebrow="Put our process to work" title="Choose the service you need" />
        <p style={{ textAlign: "center", marginTop: 34 }}>
          Want to know what sets us apart? <Link href="/why-us" className="link-arrow">See why clients choose us</Link>
        </p>
      </section>

      <CtaBanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }}
      />
    </>
  );
}
