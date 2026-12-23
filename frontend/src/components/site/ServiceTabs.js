"use client";
import SiteImage from "@/components/SiteImage";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import ServiceCard from "./ServiceCard";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Animated tabs switching between service categories (accessible tablist with arrow-key support). */
export default function ServiceTabs({ categories }) {
  const [active, setActive] = useState(0);
  const btnRefs = useRef([]);
  const [indicator, setIndicator] = useState({ width: 0, x: 0 });

  // Positions the sliding highlight under the active tab.
  // Only updates state when the position actually changes, and only re-runs when the
  // active tab changes – otherwise it would re-render in an endless loop.
  useIsoLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      const btn = btnRefs.current[active];
      if (!btn || cancelled) return;
      const next = { width: btn.offsetWidth, x: btn.offsetLeft };
      setIndicator((prev) => (prev.width === next.width && prev.x === next.x ? prev : next));
    };
    measure();
    document.fonts?.ready.then(measure); // re-measure once web fonts have loaded
    window.addEventListener("resize", measure);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", measure);
    };
  }, [active]);

  const onKeyDown = (e, idx) => {
    const n = categories.length;
    const next = { ArrowRight: (idx + 1) % n, ArrowLeft: (idx - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
    btnRefs.current[next]?.focus();
  };

  const cat = categories[active];
  if (!cat) return null;

  return (
    <>
      <div className="tabs reveal" data-delay="200" role="tablist" aria-label="Service categories">
        {categories.map((c, i) => (
          <button
            key={c.slug}
            ref={(el) => (btnRefs.current[i] = el)}
            className={`tabs__btn${i === active ? " active" : ""}`}
            role="tab"
            id={`tab-${c.slug}`}
            aria-selected={i === active}
            aria-controls={`panel-${c.slug}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            <Icon name={c.icon} />
            {c.name}
          </button>
        ))}
        <span className="tabs__indicator" aria-hidden="true" style={{ width: indicator.width, transform: `translateX(${indicator.x}px)` }} />
      </div>

      <div key={cat.slug} className="tab-panel active" id={`panel-${cat.slug}`} role="tabpanel" aria-labelledby={`tab-${cat.slug}`}>
        <div className="tab-panel__intro">
          <div className="imgwrap">
            {cat.image_url && <SiteImage src={cat.image_url} alt={cat.name} fill sizes="(max-width: 1080px) 100vw, 360px" />}
          </div>
          <div>
            <h3>{cat.name}</h3>
            <p>{cat.description}</p>
            <p style={{ marginTop: 16 }}>
              <Link href={cat.href} className="link-arrow" style={{ color: "var(--soft)" }}>
                View all {cat.name.toLowerCase()} services <Icon name="arrow" size={16} />
              </Link>
            </p>
          </div>
        </div>
        <div className="cards">
          {cat.services.map((s, i) => <ServiceCard key={s.slug} service={s} index={i} />)}
        </div>
      </div>
    </>
  );
}
