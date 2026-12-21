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
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/admin/api/badges", { cache: "no-store" });
        if (res.ok && !stopped) setBadges(await res.json());
      } catch {}
    };
    refresh();
    const t = setInterval(refresh, 30000);
    const onChat = (e) => setBadges((b) => ({ ...b, chat: e.detail }));
    const onLive = (e) => setBadges((b) => ({ ...b, livechat: e.detail }));
    const onErrorsSeen = () => { setBadges((b) => ({ ...b, errors: 0 })); refresh(); };
    window.addEventListener("admin:chat-unread", onChat);
    window.addEventListener("admin:livechat-unread", onLive);
    window.addEventListener("admin:errors-seen", onErrorsSeen);
    return () => {
      window.removeEventListener("admin:errors-seen", onErrorsSeen);
      stopped = true; clearInterval(t);
      window.removeEventListener("admin:chat-unread", onChat);
      window.removeEventListener("admin:livechat-unread", onLive);
    };
  }, [pathname]);

  const isActive = (href) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/"));

  return (
    <>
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
