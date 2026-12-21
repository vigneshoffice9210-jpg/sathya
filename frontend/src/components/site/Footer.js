import Link from "next/link";
import Icon from "@/components/Icon";
import NewsletterForm from "./NewsletterForm";
import { getCategories, getPublishedPosts, getSettings } from "@backend/lib/data";

const SOCIALS = ["facebook", "instagram", "linkedin", "twitter"];

/** Opens off-site links in a new tab; internal links use client-side navigation. */
function SmartLink({ href, children, ...rest }) {
  if (/^https?:\/\//i.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;
  if (!href.startsWith("/") || href.endsWith(".xml")) return <a href={href} {...rest}>{children}</a>;
  return <Link href={href} {...rest}>{children}</Link>;
}

/**
 * Site-wide footer: logo, contact details, the "Company" links, every service, latest blog posts.
 * Text, links and which blocks show are edited in Admin → Site settings → Footer.
 */
export default async function Footer() {
  const [categories, settings, posts] = await Promise.all([getCategories(), getSettings(), getPublishedPosts()]);
  const socials = SOCIALS.filter((s) => settings[s]);
  const showServices = settings.footer_show_services !== "0";
  const showNewsletter = settings.footer_show_newsletter !== "0";
  const [firstCat, ...otherCats] = categories;
  const latest = posts.slice(0, 3);

  const ServiceList = ({ cat }) => (
    <div className="footer__group">
      <h5><Link href={cat.href}>{cat.name}</Link></h5>
      <ul>
        {cat.services.map((s) => (
          <li key={s.slug}><Link href={s.href}>{s.title}</Link></li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="footer">
      <div className={`container footer__grid${showServices ? "" : " footer__grid--compact"}`}>
        <div className="footer__brand">
          <Link href="/" className="footer__logo" aria-label={`${settings.site_name} home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={settings.logo_url} alt={settings.logo_alt || settings.site_name} height={44} loading="lazy" />
          </Link>
          {settings.footer_about && <p>{settings.footer_about}</p>}
          <ul className="footer__contact">
            <li><Icon name="phone" size={16} /><a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a></li>
            <li><Icon name="mail" size={16} /><a href={`mailto:${settings.email}`}>{settings.email}</a></li>
            {settings.address && <li><Icon name="pin" size={16} /><span>{settings.address}</span></li>}
            {settings.business_hours && <li><Icon name="clock" size={16} /><span>{settings.business_hours}</span></li>}
          </ul>
          {socials.length > 0 && (
            <div className="socials">
              {socials.map((s) => (
                <a key={s} href={settings[s]} target="_blank" rel="noopener noreferrer" aria-label={s}>
                  <Icon name={s} size={18} />
                </a>
              ))}
            </div>
          )}
          {showNewsletter && (
            <>
              <h5 className="mt">Newsletter</h5>
              <p>Tips on growing your business online, once a month.</p>
              <NewsletterForm />
            </>
          )}
        </div>

        <nav aria-label="Company">
          <h5>Company</h5>
          <ul>
            {settings.menus.footer.map((item) => (
              <li key={item.href + item.label}><SmartLink href={item.href}>{item.label}</SmartLink></li>
            ))}
          </ul>
          <h5 className="mt">Our Services</h5>
          <ul>
            {categories.map((c) => (
              <li key={c.slug}><Link href={c.href}>{c.name}</Link></li>
            ))}
          </ul>
        </nav>

        {showServices && firstCat && <ServiceList cat={firstCat} />}

        <div>
          {showServices && otherCats.map((c) => <ServiceList key={c.slug} cat={c} />)}
          {latest.length > 0 && (
            <div className="footer__group">
              <h5><Link href="/blog">From the blog</Link></h5>
              <ul>
                {latest.map((p) => <li key={p.slug}><Link href={p.href}>{p.title}</Link></li>)}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="container footer__bottom">
        <p>{settings.copyright}</p>
        <nav aria-label="Footer" className="footer__bottom-nav">
          {settings.menus.bottom.map((item) => (
            <SmartLink key={item.href + item.label} href={item.href}>{item.label}</SmartLink>
          ))}
          <a href="#top" className="back-top" aria-label="Back to top"><Icon name="up" /></a>
        </nav>
      </div>
    </footer>
  );
}
