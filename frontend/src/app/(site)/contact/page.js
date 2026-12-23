import Link from "next/link";
import Icon from "@/components/Icon";
import PageHero from "@/components/site/PageHero";
import ContactForm from "@/components/site/ContactForm";
import { getCategories, getSettings, getPage, pageMetadata } from "@backend/lib/data";
import { BUDGET_OPTIONS, serviceOptions } from "@backend/lib/defaults";

export async function generateMetadata() {
  return pageMetadata("contact");
}

export default async function ContactPage({ searchParams }) {
  const page = await getPage("contact");
  const [{ service = "" }, categories, settings] = await Promise.all([searchParams, getCategories(), getSettings()]);
  const groups = serviceOptions(categories);
  const valid = groups.some((g) => g.options.includes(service)) ? service : "";
  const tel = settings.phone.replace(/[^\d+]/g, "");

  return (
    <>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: "Contact", href: "/contact" }]}
      />
      <section className="section contact">
        <div className="container contact__grid">
          <div className="contact__info">
            <span className="eyebrow reveal">Get in touch</span>
            <h2 className="section__title reveal" data-delay="100">We&apos;d love to hear about your project</h2>
            <p className="reveal" data-delay="150">Fill in the form, call us or drop us an email – whichever suits you best.</p>
            <ul className="contact__list reveal" data-delay="200">
              <li>
                <span className="contact__icon"><Icon name="phone" /></span>
                <div><small>Call us</small><a href={`tel:${tel}`}>{settings.phone}</a></div>
              </li>
              <li>
                <span className="contact__icon"><Icon name="mail" /></span>
                <div><small>Email us</small><a href={`mailto:${settings.email}`}>{settings.email}</a></div>
              </li>
              <li>
                <span className="contact__icon"><Icon name="pin" /></span>
                <div><small>Visit us</small><span>{settings.address}</span></div>
              </li>
              {settings.business_hours && (
                <li>
                  <span className="contact__icon"><Icon name="clock" /></span>
                  <div><small>Business hours</small><span>{settings.business_hours}</span></div>
                </li>
              )}
            </ul>
            <div className="contact__extra reveal" data-delay="250">
              <strong>Not sure what you need?</strong> Browse our{" "}
              {categories.map((c, i) => (
                <span key={c.slug}>
                  <Link href={c.href}>{c.name}</Link>
                  {i < categories.length - 2 ? ", " : i === categories.length - 2 ? " and " : ""}
                </span>
              ))}{" "}
              services, or see <Link href="/process">how we work</Link>.
            </div>
          </div>
          <ContactForm siteName={settings.site_name} serviceGroups={groups} budgets={BUDGET_OPTIONS} initialService={valid} />
        </div>
      </section>
    </>
  );
}
