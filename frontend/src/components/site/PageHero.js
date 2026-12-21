import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { absoluteUrl } from "@backend/lib/site";

/**
 * Banner at the top of every inner page, with visible breadcrumbs
 * and matching BreadcrumbList structured data for Google.
 * crumbs: [{ label, href }] – the last crumb is the current page.
 */
export default function PageHero({ eyebrow, title, lead, crumbs = [] }) {
  const trail = [{ label: "Home", href: "/" }, ...crumbs];
  return (
    <section className="page-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <ol>
            {trail.map((c, i) => (
              <li key={c.href}>
                {i < trail.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: absoluteUrl(c.href) })),
        }}
      />
    </section>
  );
}
