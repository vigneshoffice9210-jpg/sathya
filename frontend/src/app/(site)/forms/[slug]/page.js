import { notFound } from "next/navigation";
import PageHero from "@/components/site/PageHero";
import DynamicForm from "@/components/site/DynamicForm";
import { getPublicForm } from "@backend/lib/forms";

// A form built in Admin → Forms, on its own page: /forms/<slug>
export async function generateMetadata({ params }) {
  const form = await getPublicForm((await params).slug);
  if (!form) return { title: "Form not found", robots: { index: false } };
  return {
    title: form.title || "Form",
    description: form.description || undefined,
    alternates: { canonical: `/forms/${form.slug}` },
    robots: { index: false, follow: true }, // thin pages: keep them out of search results
  };
}

export default async function FormPage({ params }) {
  const form = await getPublicForm((await params).slug);
  if (!form) notFound();
  return (
    <>
      <PageHero eyebrow="Get in touch" title={form.title || "Fill in the form"} lead={form.description} crumbs={[{ label: form.title || "Form", href: `/forms/${form.slug}` }]} />
      <section className="section">
        <div className="container dform-page">
          <DynamicForm form={{ ...form, title: "", description: "" }} />
        </div>
      </section>
    </>
  );
}
