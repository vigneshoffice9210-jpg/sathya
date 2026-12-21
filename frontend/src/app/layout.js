import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { SITE_URL } from "@backend/lib/site";
import ErrorReporter from "@/components/ErrorReporter";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Sathya Infosystems | Web Development, Mobile Apps & Digital Marketing",
    template: "%s | Sathya Infosystems",
  },
  description:
    "Sathya Infosystems builds websites, e-commerce stores and mobile apps, and runs SEO and internet marketing campaigns that grow your business.",
  applicationName: "Sathya Infosystems",
  keywords: ["web development company", "website design", "ecommerce website", "mobile app development", "android app development", "ios app development", "SEO services", "digital marketing", "WordPress development", "Magento development"],
  openGraph: {
    type: "website",
    siteName: "Sathya Infosystems",
    locale: "en_IN",
    images: [{ url: "/logo.png", width: 1200, height: 340, alt: "Sathya Infosystems" }],
  },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.png", apple: "/icon.png" },
  robots: { index: true, follow: true },
};

export const viewport = { themeColor: "#0a6fc2" };

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${jakarta.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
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
