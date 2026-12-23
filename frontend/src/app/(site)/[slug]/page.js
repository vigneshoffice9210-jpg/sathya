import { notFound } from "next/navigation";
import PageHero from "@/components/site/PageHero";
import EmbeddedForm from "@/components/site/EmbeddedForm";
import { CtaBanner } from "@/components/site/Sections";
import { getCustomPage } from "@backend/lib/data";
import { RichText } from "@backend/lib/richtext";

// Pages created in Admin → Pages → New page, served at /<slug>.
// Fixed routes (/about, /services, /blog…) always take priority over this one.
export const revalidate = 300;

// Built on first visit and then cached (ISR); saving a page in the admin refreshes it
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const page = await getCustomPage((await params).slug);
  if (!page) return { title: "Page not found", robots: { index: false } };
  const title = page.meta_title || page.title;
  const description = page.meta_description || page.lead || undefined;
  return { title, description, alternates: { canonical: page.href }, openGraph: { type: "website", title, description, url: page.href } };
}

export default async function CustomPage({ params }) {
  const page = await getCustomPage((await params).slug);
  if (!page) notFound();
  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.title} lead={page.lead} crumbs={[{ label: page.title, href: page.href }]} />
      {page.content.trim() && (
        <section className="section">
          <div className="container custom-page">
            <RichText source={page.content} className="prose" renderForm={(slug) => <EmbeddedForm slug={slug} />} />
          </div>
        </section>
      )}
      <CtaBanner />
    </>
  );
}
