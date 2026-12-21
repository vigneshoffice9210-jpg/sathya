"use client";
import { useEffect, useState } from "react";

export default function Toaster() {
  const [msg, setMsg] = useState("");
  const [show, setShow] = useState(false);
  useEffect(() => {
    let timer;
    const onToast = (e) => {
      setMsg(e.detail);
      setShow(true);
      clearTimeout(timer);
      timer = setTimeout(() => setShow(false), 4000);
    };
    window.addEventListener("sathya:toast", onToast);
    return () => { window.removeEventListener("sathya:toast", onToast); clearTimeout(timer); };
  }, []);
  return <div className={`toast${show ? " show" : ""}`} role="status" aria-live="polite">{msg}</div>;
}
