"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { botAnswer, parseBotMessage, QUICK_REPLIES } from "@backend/lib/chatbot";
import { EMAIL_RE } from "@backend/lib/validation";
import { track } from "./track";
import useFormToken from "./useFormToken";

const API = "/api/live-chat";
const OPEN_POLL_MS = 4000;
const CLOSED_POLL_MS = 25000;
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

const Svg = ({ d, size = 22, fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  chat: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5z",
  close: "M18 6 6 18M6 6l12 12",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  minus: "M5 12h14",
};

let localId = 0;
const local = (from, body) => ({ id: `l${++localId}`, from, body, at: new Date().toISOString() });

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = "Please enter your name.";
  if (!EMAIL_RE.test(f.email.trim())) e.email = f.email.trim() ? "Enter a valid email, like name@company.com." : "Please enter your email so we can reply.";
  if (f.phone.trim() && !/^\+?[\d\s()-]{7,20}$/.test(f.phone.trim())) e.phone = "Enter a valid phone number, or leave it empty.";
  if (!f.message.trim()) e.message = "Please type your question.";
  return e;
}

/** A message from the assistant: text plus link buttons. Only bot messages are parsed for links. */
function BotBody({ body, onNavigate }) {
  const { text, links } = parseBotMessage(body);
  return (
    <>
      {text && <p>{text}</p>}
      {links.length > 0 && (
        <div className="lc-links">
          {links.map((l) =>
            l.href.startsWith("/") ? (
              <Link key={l.href + l.label} href={l.href} onClick={onNavigate}>{l.label}</Link>
            ) : (
              <a key={l.href + l.label} href={l.href} {...(l.href.startsWith("https://") ? { target: "_blank", rel: "noopener" } : {})}>{l.label}</a>
            )
          )}
        </div>
      )}
    </>
  );
}

/**
 * Website chat: an assistant that answers common questions instantly, then hands the visitor over to the team.
 * config: { title, welcome, offline, logo, siteName } · ctx: what the assistant knows (contact details, services)
 */
export default function ChatWidget({ config, ctx }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("bot"); // bot → form → live
  const [botMsgs, setBotMsgs] = useState(() => [local("bot", config.welcome)]);
  const [live, setLive] = useState({ chat: null, messages: [] });
  const [online, setOnline] = useState(false);
  const [unread, setUnread] = useState(0);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const formToken = useFormToken({ lazy: true });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [teaser, setTeaser] = useState(false);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastId = useRef(0);
  const openRef = useRef(false);
  const modeRef = useRef("bot");
  useEffect(() => { openRef.current = open; }, [open]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  // After "Start a new chat" the ended chat must not come back, even if a poll answers before the server forgot it
  const forgotRef = useRef(false);

  // The assistant conversation (before the team joins) lives only in the browser: keep it for this visit,
  // so reloading or opening another page doesn't start it over
  const restored = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("lc-bot") || "null");
      if (saved?.msgs?.length) {
        localId = Math.max(localId, ...saved.msgs.map((m) => Number(String(m.id).slice(1)) || 0));
        setBotMsgs(saved.msgs.slice(-60));
        if (saved.mode === "form") setMode((m) => (m === "live" ? m : "form"));
        if (saved.form) setForm((f) => ({ ...f, ...saved.form, website: "" }));
      }
    } catch {}
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current || mode === "live") return;
    const { website, ...fields } = form;
    try { sessionStorage.setItem("lc-bot", JSON.stringify({ msgs: botMsgs.slice(-60), mode, form: fields })); } catch {}
  }, [botMsgs, mode, form]);
  // Get the bot-protection token as soon as the "Talk to our team" form opens
  useEffect(() => { if (open && mode === "form") formToken.prime(); }, [open, mode, formToken.prime]);

  const scrollToEnd = () => requestAnimationFrame(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; });

  const mergeLive = useCallback((data) => {
    setLive((prev) => {
      const seen = new Set(prev.messages.map((m) => m.id));
      const add = (data.messages || []).filter((m) => !seen.has(m.id));
      if (add.length) lastId.current = Math.max(lastId.current, ...add.map((m) => m.id));
      return { chat: data.chat || prev.chat, messages: add.length ? [...prev.messages, ...add] : prev.messages };
    });
  }, []);

  const poll = useCallback(async (seen) => {
    try {
      const res = await fetch(`${API}?after=${lastId.current}${seen ? "&seen=1" : ""}`, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      setOnline(Boolean(data.online));
      // An ended chat stays visible ("This chat has ended" + Start a new chat) until the visitor starts a new one
      if (data.chat && !(data.chat.status !== "open" && forgotRef.current)) {
        mergeLive(data);
        if (modeRef.current !== "live") setMode("live");
        setUnread(seen ? 0 : data.unread);
        if (data.messages.length) scrollToEnd();
      }
      return data;
    } catch {
      return null;
    }
  }, [mergeLive]);

  // Resume an existing conversation (cookie) on first load
  useEffect(() => { poll(false); }, [poll]);

  // Keep polling while there is a live conversation (fast when open, slow for the unread badge)
  useEffect(() => {
    if (mode !== "live" || live.chat?.status !== "open") return;
    const t = setInterval(() => { if (!document.hidden) poll(openRef.current); }, open ? OPEN_POLL_MS : CLOSED_POLL_MS);
    return () => clearInterval(t);
  }, [mode, open, live.chat?.status, poll]);

  // A gentle invitation after a few seconds, once per browser session
  useEffect(() => {
    if (sessionStorage.getItem("lc-teaser")) return;
    const t = setTimeout(() => { if (!openRef.current && modeRef.current !== "live") setTeaser(true); }, 9000);
    return () => clearTimeout(t);
  }, []);

  const toggle = (next = !open) => {
    setOpen(next);
    setTeaser(false);
    sessionStorage.setItem("lc-teaser", "1");
    if (next) {
      poll(true);
      scrollToEnd();
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // ---------- Assistant (before a conversation with the team starts) ----------
  const botSay = (body, then) => {
    setTyping(true);
    scrollToEnd();
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 + Math.min(body.length * 4, 600);
    setTimeout(() => {
      setTyping(false);
      setBotMsgs((m) => [...m, local("bot", body)]);
      then?.();
      scrollToEnd();
    }, delay);
  };

  const ask = (input, label = input) => {
    setBotMsgs((m) => [...m, local("visitor", label)]);
    scrollToEnd();
    const ans = botAnswer(input, ctx);
    if (ans && !ans.handoff) {
      botSay(ans.text);
      return;
    }
    const isQuestion = input !== "human" && !ans?.handoff;
    setForm((f) => ({ ...f, message: isQuestion ? label : f.message }));
    botSay(
      ans?.handoff ? ans.text : "Good question! Let me connect you with our team. Please share your name and email, so we can reply even if you leave the page.",
      () => setMode("form")
    );
  };

  const onBotSubmit = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    ask(t);
  };

  // ---------- Pre-chat form ----------
  const setField = (k, v) => {
    const next = { ...form, [k]: v };
    setForm(next);
    if (touched[k] || errors[k]) setErrors((e) => ({ ...e, [k]: validate(next)[k] }));
  };
  const blur = (k) => { setTouched((t) => ({ ...t, [k]: true })); setErrors((e) => ({ ...e, [k]: validate(form)[k] })); };

  const startChat = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    setTouched({ name: true, email: true, phone: true, message: true });
    if (Object.keys(errs).length) { e.currentTarget.querySelector("[aria-invalid='true']")?.focus(); return; }
    setSending(true);
    setNotice("");
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", ...form, page: pathname, ft: await formToken.ensure() }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.renew) formToken.renew();
      if (!res.ok || !data.ok) {
        if (data.errors) setErrors(data.errors);
        setNotice(data.message || "We couldn't start the chat. Please try again.");
        return;
      }
      track("chat_start", { page: pathname });
      forgotRef.current = false; // this new chat may be closed later, and the visitor should then see it
      try { sessionStorage.removeItem("lc-bot"); } catch {}
      lastId.current = 0;
      setLive({ chat: null, messages: [] });
      mergeLive(data);
      setOnline(Boolean(data.online));
      setMode("live");
      setText("");
      scrollToEnd();
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch {
      setNotice("You seem to be offline. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  // ---------- Live conversation ----------
  const sendLive = async (e) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setNotice("");
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", body, after: lastId.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setNotice(data.message || "Your message wasn't sent. Please try again.");
        if (data.closed) setLive((l) => ({ ...l, chat: { ...l.chat, status: "closed" } }));
        if (data.reset) restart();
        return;
      }
      setText("");
      mergeLive(data);
      setOnline(Boolean(data.online));
      scrollToEnd();
    } catch {
      setNotice("You seem to be offline. Your message wasn't sent.");
    } finally {
      setSending(false);
    }
  };

  const endChat = async () => {
    if (!window.confirm("End this chat? You can start a new one at any time.")) return;
    await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "end" }) }).catch(() => {});
    await poll(true);
    setLive((l) => ({ ...l, chat: l.chat && { ...l.chat, status: "closed" } }));
  };

  const restart = () => {
    // Unlink this browser from the ended chat, so it doesn't reappear on the next page or poll
    forgotRef.current = true;
    try { sessionStorage.removeItem("lc-bot"); } catch {}
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "forget" }) }).catch(() => {});
    lastId.current = 0;
    setLive({ chat: null, messages: [] });
    setBotMsgs([local("bot", config.welcome)]);
    setForm((f) => ({ ...f, message: "" }));
    setNotice("");
    setMode("bot");
    scrollToEnd();
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.currentTarget.form.requestSubmit();
    }
  };

  const closed = mode === "live" && live.chat?.status === "closed";
  const msgs = mode === "live" ? live.messages : botMsgs;
  const showQuick = mode === "bot" && !typing && botMsgs[botMsgs.length - 1]?.from === "bot";
  const statusText = mode === "live" && online ? "Our team is online" : online ? "Online · replies in minutes" : "Assistant · team replies by email";
  const fieldProps = (k) => ({
    id: `lc-${k}`, value: form[k], onChange: (e) => setField(k, e.target.value), onBlur: () => blur(k),
    "aria-invalid": errors[k] ? "true" : "false", "aria-describedby": errors[k] ? `lc-${k}-err` : undefined,
  });

  return (
    <div className={`lc${open ? " lc--open" : ""}`}>
      {teaser && !open && (
        <div className="lc-teaser" role="status">
          <button type="button" className="lc-teaser__x" aria-label="Dismiss" onClick={() => { setTeaser(false); sessionStorage.setItem("lc-teaser", "1"); }}>
            <Svg d={ICON.close} size={14} />
          </button>
          <button type="button" className="lc-teaser__body" onClick={() => toggle(true)}>
            👋 Hi! Planning a website, app or marketing campaign? <strong>Chat with us</strong>
          </button>
        </div>
      )}

      <section className="lc-panel" role="dialog" aria-modal="false" aria-label={config.title} aria-hidden={!open} inert={!open ? true : undefined}>
        <header className="lc-head">
          <span className="lc-head__logo" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={config.logo} alt="" />
          </span>
          <div className="lc-head__text">
            <strong>{config.title}</strong>
            <span><i className={`lc-dot${online ? " lc-dot--on" : ""}`} aria-hidden="true" />{statusText}</span>
          </div>
          {mode === "live" && !closed && <button type="button" className="lc-head__end" onClick={endChat}>End chat</button>}
          <button type="button" className="lc-head__btn" aria-label="Minimise chat" onClick={() => toggle(false)}><Svg d={ICON.minus} size={20} /></button>
        </header>

        <div className="lc-body" ref={listRef} aria-live="polite">
          {msgs.map((m) => (
            <div key={m.id} className={`lc-msg lc-msg--${m.from}`}>
              {m.from !== "visitor" && <span className="lc-msg__who">{m.from === "bot" ? "Assistant" : m.name}</span>}
              <div className="lc-msg__bubble">
                {m.from === "bot" ? <BotBody body={m.body} onNavigate={() => { if (window.innerWidth < 560) setOpen(false); }} /> : <p>{m.body}</p>}
              </div>
              {mode === "live" && <time className="lc-msg__time" dateTime={m.at}>{timeFmt.format(new Date(m.at))}</time>}
            </div>
          ))}
          {typing && <div className="lc-msg lc-msg--bot"><div className="lc-msg__bubble lc-typing" aria-label="Assistant is typing"><i /><i /><i /></div></div>}

          {showQuick && (
            <div className="lc-quick">
              {QUICK_REPLIES.map((q) => <button key={q.id} type="button" onClick={() => ask(q.id, q.label)}>{q.label}</button>)}
            </div>
          )}

          {mode === "form" && (
            <form className="lc-form" onSubmit={startChat} onFocusCapture={formToken.prime} noValidate>
              <p className="lc-form__title">Talk to our team</p>
              <div className="lc-field">
                <label htmlFor="lc-name">Your name *</label>
                <input {...fieldProps("name")} autoComplete="name" maxLength={100} />
                {errors.name && <small id="lc-name-err" className="lc-err">{errors.name}</small>}
              </div>
              <div className="lc-field">
                <label htmlFor="lc-email">Email *</label>
                <input {...fieldProps("email")} type="email" autoComplete="email" maxLength={190} />
                {errors.email && <small id="lc-email-err" className="lc-err">{errors.email}</small>}
              </div>
              <div className="lc-field">
                <label htmlFor="lc-phone">Phone <span>(optional)</span></label>
                <input {...fieldProps("phone")} type="tel" autoComplete="tel" maxLength={30} />
                {errors.phone && <small id="lc-phone-err" className="lc-err">{errors.phone}</small>}
              </div>
              <div className="lc-field">
                <label htmlFor="lc-message">Your question *</label>
                <textarea {...fieldProps("message")} rows={3} maxLength={1000} />
                {errors.message && <small id="lc-message-err" className="lc-err">{errors.message}</small>}
              </div>
              <input className="lc-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} name="website" />
              <button type="submit" className="lc-form__submit" disabled={sending}>{sending ? "Starting chat…" : "Start chat"}</button>
              <button type="button" className="lc-form__back" onClick={() => setMode("bot")}>Back to the assistant</button>
              <small className="lc-form__note">We use your details only to reply to you.</small>
            </form>
          )}

          {closed && (
            <div className="lc-closed">
              <p>This chat has ended.</p>
              <button type="button" onClick={restart}>Start a new chat</button>
            </div>
          )}
        </div>

        {notice && <p className="lc-notice" role="alert">{notice}</p>}

        {mode !== "form" && !closed && (
          <form className="lc-input" onSubmit={mode === "live" ? sendLive : onBotSubmit}>
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={1000}
              placeholder={mode === "live" ? "Type your message…" : "Ask a question…"}
              aria-label="Message"
            />
            <button type="submit" aria-label="Send" disabled={!text.trim() || sending}><Svg d={ICON.send} size={18} /></button>
          </form>
        )}
      </section>

      <button type="button" className="lc-launcher" aria-label={open ? "Close chat" : `Open chat${unread ? ` (${unread} new)` : ""}`} aria-expanded={open} onClick={() => toggle()}>
        <span className="lc-launcher__icon lc-launcher__icon--chat"><Svg d={ICON.chat} size={26} /></span>
        <span className="lc-launcher__icon lc-launcher__icon--close"><Svg d={ICON.close} size={24} /></span>
        {unread > 0 && !open && <span className="lc-launcher__badge">{unread}</span>}
      </button>
    </div>
  );
}
