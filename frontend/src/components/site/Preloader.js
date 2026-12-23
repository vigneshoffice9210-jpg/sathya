"use client";
import { useEffect, useState } from "react";

/** Brief branded intro on the first full page load only (not on client-side navigation). */
export default function Preloader({ logo = "/logo.png" }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const finish = () => setTimeout(() => setDone(true), 350);
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
    // Never hold visitors for long on slow connections
    const safety = setTimeout(() => setDone(true), 1500);
    return () => clearTimeout(safety);
  }, []);
  return (
    <div className={`preloader${done ? " done" : ""}`} aria-hidden="true">
      <div className="preloader__inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" className="preloader__logo" width="220" height="62" />
        <div className="preloader__bar"><span /></div>
      </div>
    </div>
  );
}
