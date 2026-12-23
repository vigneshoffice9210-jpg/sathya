import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SITE_URL } from "@backend/lib/site";
import { getSettings } from "@backend/lib/data";
import { buildPalette, themeCss } from "@backend/lib/theme";
import ErrorReporter from "@/components/ErrorReporter";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

/** Name, description, logo and icon come from Admin → Site settings, so the same code serves any company. */
export async function generateMetadata() {
  const s = await getSettings();
  const name = s.site_name;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: s.tagline ? `${name} | ${s.tagline}` : name, template: `%s | ${name}` },
    description: s.footer_about || s.tagline,
    applicationName: name,
    openGraph: {
      type: "website",
      siteName: name,
      locale: "en_IN",
      images: [{ url: s.logo_url, alt: s.logo_alt || name }],
    },
    twitter: { card: "summary_large_image" },
    icons: { icon: s.favicon_url, apple: s.favicon_url },
    robots: { index: true, follow: true },
  };
}

export async function generateViewport() {
  const s = await getSettings();
  return { themeColor: buildPalette(s.theme_brand, s.theme_dark)["--blue"] };
}

export default async function RootLayout({ children }) {
  const s = await getSettings();
  const theme = themeCss(s.theme_brand, s.theme_dark);
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${jakarta.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* Brand colours from Admin → Site settings (empty for the default theme) */}
        {theme && <style id="brand-theme" dangerouslySetInnerHTML={{ __html: theme }} />}
        {/* Hide reveal-animated content only while the animation code can show it again.
            Fail-safe: if that code hasn't started within 2.5s (blocked or failed scripts), show everything. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement;d.classList.add('js');setTimeout(function(){if(!d.classList.contains('fx-ready'))d.classList.remove('js')},2500)",
          }}
        />
      </head>
      <body id="top">
        {children}
        <ErrorReporter />
      </body>
    </html>
  );
}
