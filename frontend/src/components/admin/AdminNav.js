"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AIcon from "./AIcon";

/**
 * Sidebar navigation, grouped, with live badges (new enquiries, unread chat)
 * refreshed every 30 seconds while the tab is visible.
 * groups: [{ title, items: [{ href, label, icon, badge?: "enquiries" | "chat" }] }]
 */
export default function AdminNav({ groups, initialBadges }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [badges, setBadges] = useState(initialBadges);
  const [problem, setProblem] = useState(null); // shown when the server or database can't be reached
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    let stopped = false;
    let t;
    const refresh = async () => {
      clearTimeout(t);
      // Background tab: don't check, and keep showing what we last knew
      if (document.hidden) { t = setTimeout(refresh, 30000); return; }
      let trouble = null;
      try {
        const res = await fetch("/adminportal/api/badges", { cache: "no-store" });
        if (res.ok) {
          if (!stopped) setBadges(await res.json());
        } else if (res.status === 401) {
          window.location.assign("/adminportal?expired=1"); // signed out elsewhere or timed out
          return;
        } else {
          trouble = (await res.json().catch(() => null))?.error || "The server had a problem. Retrying…";
        }
      } catch {
        trouble = "Can't reach the website server. Check that it's running and your internet connection.";
      }
      if (stopped) return;
      setProblem(trouble);
      // Check again soon while something is wrong, otherwise every 30 seconds
      t = setTimeout(refresh, trouble ? 10000 : 30000);
    };
    refresh();
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const onChat = (e) => setBadges((b) => ({ ...b, chat: e.detail }));
    const onLive = (e) => setBadges((b) => ({ ...b, livechat: e.detail }));
    const onErrorsSeen = () => { setBadges((b) => ({ ...b, errors: 0 })); refresh(); };
    window.addEventListener("admin:chat-unread", onChat);
    window.addEventListener("admin:livechat-unread", onLive);
    window.addEventListener("admin:errors-seen", onErrorsSeen);
    return () => {
      window.removeEventListener("admin:errors-seen", onErrorsSeen);
      stopped = true; clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("admin:chat-unread", onChat);
      window.removeEventListener("admin:livechat-unread", onLive);
    };
  }, [pathname]);

  const isActive = (href) => (href === "/adminportal" ? pathname === "/adminportal" : pathname === href || pathname.startsWith(href + "/"));

  return (
    <>
      {problem && (
        <div className="a-conn" role="alert">
          <AIcon name="alert" size={18} />
          <span><strong>Connection problem.</strong> {problem} Changes can't be saved until this is fixed; this message disappears when it's back.</span>
        </div>
      )}
      <button className="a-menu-btn" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen((o) => !o)}>
        <AIcon name={open ? "x" : "menu"} /> {open ? "Close" : "Menu"}
      </button>
      <nav id="admin-nav" className={`a-nav${open ? " open" : ""}`} aria-label="Admin">
        {groups.map((g) => (
          <div className="a-nav__group" key={g.title || "main"}>
            {g.title && <span className="a-nav__title">{g.title}</span>}
            {g.items.map((item) => {
              const active = isActive(item.href);
              const count = item.badge ? badges?.[item.badge] || 0 : 0;
              return (
                <Link key={item.href} href={item.href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
                  <AIcon name={item.icon} />
                  <span>{item.label}</span>
                  {count > 0 && <span className="a-badge" aria-label={`${count} new`}>{count > 99 ? "99+" : count}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </>
  );
}
