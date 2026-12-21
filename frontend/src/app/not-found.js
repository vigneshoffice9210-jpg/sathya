import Header from "@/components/site/Header";
import Footer from "@/components/site/Footer";
import NotFoundContent from "@/components/site/NotFoundContent";
import { getSettings } from "@backend/lib/data";

export const metadata = { title: "Page not found", robots: { index: false } };

// Catches URLs that match no route at all
export default async function GlobalNotFound() {
  const settings = await getSettings();
  return (
    <>
      <Header
        menu={settings.menus.header}
        cta={{ show: settings.header_cta_show !== "0", label: settings.header_cta_label, href: settings.header_cta_href }}
        logo={{ src: settings.logo_url, alt: settings.logo_alt || settings.site_name }}
      />
      <main><NotFoundContent /></main>
      <Footer />
    </>
  );
}
