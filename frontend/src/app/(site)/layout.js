import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import Effects from "@/components/site/Effects";
import Preloader from "@/components/site/Preloader";
import Toaster from "@/components/site/Toaster";
import ChatWidget from "@/components/site/ChatWidget";
import JsonLd from "@/components/JsonLd";
import TrackingTags from "@/components/site/TrackingTags";
import { getTrackingConfig } from "@backend/lib/integrations";
import { getCategories, getSettings } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";

// Search Console / Bing ownership tags (Admin → Tags & tracking)
export async function generateMetadata() {
  const t = await getTrackingConfig();
  const other = t.bingVerification ? { "msvalidate.01": t.bingVerification } : undefined;
  return t.googleVerification || other ? { verification: { ...(t.googleVerification && { google: t.googleVerification }), ...(other && { other }) } } : {};
}

export default async function SiteLayout({ children }) {
  const [settings, categories, tracking] = await Promise.all([getSettings(), getCategories(), getTrackingConfig()]);
  const sameAs = ["facebook", "instagram", "linkedin", "twitter"].map((k) => settings[k]).filter(Boolean);

  return (
    <>
      <Preloader logo={settings.logo_url} />
      <Effects />
      <Header
        menu={settings.menus.header}
        cta={{ show: settings.header_cta_show !== "0", label: settings.header_cta_label, href: settings.header_cta_href }}
        logo={{ src: settings.logo_url, alt: settings.logo_alt || settings.site_name }}
      />
      <main>{children}</main>
      <Footer />
      <Toaster />
      <TrackingTags config={tracking} />
      {settings.chat_enabled !== "0" && (
        <ChatWidget
          config={{ title: settings.chat_title, welcome: settings.chat_welcome, logo: settings.logo_url, siteName: settings.site_name }}
          ctx={{
            siteName: settings.site_name, phone: settings.phone, email: settings.email, address: settings.address, hours: settings.business_hours,
            categories: categories.map((c) => ({ name: c.name, href: c.href, services: c.services.map((s) => ({ title: s.title, href: s.href })) })),
          }}
        />
      )}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: settings.site_name,
          url: absoluteUrl("/"),
          logo: /^https?:/.test(settings.logo_url) ? settings.logo_url : absoluteUrl(settings.logo_url),
          email: settings.email,
          telephone: settings.phone,
          address: settings.address,
          contactPoint: [{ "@type": "ContactPoint", telephone: settings.phone, email: settings.email, contactType: "sales", areaServed: "IN", availableLanguage: ["English"] }],
          ...(sameAs.length ? { sameAs } : {}),
        }}
      />
    </>
  );
}
