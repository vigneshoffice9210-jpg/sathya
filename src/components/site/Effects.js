"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Page-wide animations, re-applied on every route change:
 * scroll progress, reveal-on-scroll, counters, skill bars, 3D tilt, magnetic buttons, parallax.
 */
export default function Effects() {
  const pathname = usePathname();

  // Scroll progress bar + pointer effects (set up once)
  useEffect(() => {
    document.documentElement.classList.add("fx-ready"); // tells the fail-safe in layout.js that animations are running
    const progress = document.getElementById("scrollProgress");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      if (progress) progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      if (!reduce) {
        document.querySelectorAll("[data-parallax]").forEach((el) => {
          if (scrollY < innerHeight) el.style.transform = `scale(1.06) translateY(${scrollY * 0.06}px)`;
        });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (!fine || reduce) return () => window.removeEventListener("scroll", onScroll);

    let tiltEl = null;
    let magEl = null;
    const onMove = (e) => {
      const t = e.target.closest?.(".tilt");
      if (tiltEl && tiltEl !== t) tiltEl.style.transform = "";
      tiltEl = t;
      if (t) {
        const r = t.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        const max = t.classList.contains("card") ? 6 : 8;
        t.style.transform = `perspective(900px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) translateY(-4px)`;
        t.style.setProperty("--mx", `${x * 100}%`);
        t.style.setProperty("--my", `${y * 100}%`);
      }
      const m = e.target.closest?.(".magnetic");
      if (magEl && magEl !== m) { magEl.style.setProperty("--bx", "0px"); magEl.style.setProperty("--by", "0px"); }
      magEl = m;
      if (m) {
        const r = m.getBoundingClientRect();
        m.style.setProperty("--bx", `${(e.clientX - r.left - r.width / 2) * 0.25}px`);
        m.style.setProperty("--by", `${(e.clientY - r.top - r.height / 2) * 0.35}px`);
      }
    };
    const onLeave = () => {
      if (tiltEl) tiltEl.style.transform = "";
      if (magEl) { magEl.style.setProperty("--bx", "0px"); magEl.style.setProperty("--by", "0px"); }
      tiltEl = magEl = null;
    };
    document.addEventListener("mousemove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  // Observers for the newly rendered page
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const reveal = new IntersectionObserver(
      (entries, obs) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        setTimeout(() => el.classList.add("in"), Number(el.dataset.delay || 0));
        obs.unobserve(el);
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    const scanReveal = () => document.querySelectorAll(".reveal:not(.in)").forEach((el) => reveal.observe(el));
    scanReveal();

    // Content can also change without a route change (blog category filter, pagination via ?query,
    // tabs): watch for newly inserted elements so they are revealed too.
    let raf = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { scanReveal(); scanBars(); });
    });

    const animateCount = (el) => {
      const target = Number(el.dataset.target) || 0;
      if (reduce) { el.textContent = target; return; }
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / 1800, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const counters = new IntersectionObserver(
      (entries, obs) => entries.forEach((e) => { if (e.isIntersecting) { animateCount(e.target); obs.unobserve(e.target); } }),
      { threshold: 0.6 }
    );
    document.querySelectorAll(".counter").forEach((el) => { el.textContent = "0"; counters.observe(el); });

    const bars = new IntersectionObserver(
      (entries, obs) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.style.width = `${e.target.dataset.width}%`;
        obs.unobserve(e.target);
      }),
      { threshold: 0.5 }
    );
    function scanBars() { document.querySelectorAll(".progress__bar span").forEach((el) => bars.observe(el)); }
    scanBars();
    mo.observe(document.body, { childList: true, subtree: true });

    return () => { cancelAnimationFrame(raf); mo.disconnect(); reveal.disconnect(); counters.disconnect(); bars.disconnect(); };
  }, [pathname]);

  return <div className="scroll-progress" id="scrollProgress" />;
}
