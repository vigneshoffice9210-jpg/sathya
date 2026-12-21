"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV } from "@backend/lib/nav";

/**
 * Site header. Menu, button and logo come from Admin → Site settings (passed in by the site layout).
 */
export default function Header({ menu = NAV, cta = { show: true, label: "Get a Free Quote", href: "/contact" }, logo = { src: "/logo.png", alt: "Sathya Infosystems" } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the menu when the route changes
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.classList.toggle("no-scroll", open);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Every page opens with a dark banner (home hero or inner page hero), so the transparent header uses light links.
  // Start dark (no flash on first paint), then confirm against the DOM (e.g. pages without a banner).
  const [onDark, setOnDark] = useState(true);
  useEffect(() => setOnDark(!!document.querySelector(".page-hero, [data-dark-hero]")), [pathname]);

  const isActive = (href) => (href === "/" ? pathname === "/" : href.startsWith("/") && (pathname === href || pathname.startsWith(href + "/")));

  return (
    <header className={`header${scrolled ? " scrolled" : ""}${onDark ? " header--onDark" : ""}`}>
      <div className="container header__inner">
        <Link href="/" className="header__logo" aria-label={`${logo.alt} home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo.src} alt={logo.alt} height={50} fetchPriority="high" />
        </Link>
        <nav className={`nav${open ? " open" : ""}`} id="nav" aria-label="Main">
          <ul className="nav__list">
            {menu.map((item) => (
              <li key={item.href + item.label}>
                <Link
                  href={item.href}
                  className={`nav__link${isActive(item.href) ? " active" : ""}`}
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {cta.show && <Link href={cta.href} className="btn btn--primary nav__cta magnetic">{cta.label}</Link>}
        </nav>
        <button
          className={`burger${open ? " open" : ""}`}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="nav"
          onClick={() => setOpen((o) => !o)}
        >
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
