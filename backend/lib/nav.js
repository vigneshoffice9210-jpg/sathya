// Default main menu. The live menu is edited in Admin → Site settings → Header and stored in the database;
// this list is used for new installs and whenever the database can't be reached.
export const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/process", label: "Process" },
  { href: "/why-us", label: "Why Us" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export const FOOTER_NAV = NAV.filter((n) => n.href !== "/");

export const FOOTER_BOTTOM_NAV = [
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
  { href: "/sitemap.xml", label: "Sitemap" },
];
