"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { deleteLiveChat, saveLiveChatAsEnquiry, sendLiveReply, setLiveChatStatus } from "@backend/actions/livechat-actions";
import { parseBotMessage } from "@backend/lib/chatbot";
import { initials, timeAgo } from "@backend/lib/format";
import AIcon from "./AIcon";

const POLL_MS = 4000;
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const fullFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const QUICK = [
  "Thanks for reaching out! Let me check that for you.",
  "Could you share a little more about your project (type of site/app, pages, timeline)?",
  "I'll email you a detailed quote shortly.",
  "Would a quick call work? Please share a convenient time.",
];

function dayLabel(iso) {
  const d = dayFmt.format(new Date(iso));
  if (d === dayFmt.format(new Date())) return "Today";
  if (d === dayFmt.format(new Date(Date.now() - 86400000))) return "Yesterday";
  return d;
}

/** Short, soft notification sound for new visitor messages (silently skipped if the browser blocks audio). */
function ping() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = ping.ctx || (ping.ctx = new Ctx());
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.setValueAtTime(1175, ctx.currentTime + 0.09);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.32);
  } catch {}
}

export default function LiveChatInbox({ me, canDelete, canEnquiry, initial }) {
  const [status, setStatus] = useState(initial.status);
  const [q, setQ] = useState("");
  const [chats, setChats] = useState(initial.chats);
  const [counts, setCounts] = useState(initial.counts);
  const [chat, setChat] = useState(initial.chat);
  const [messages, setMessages] = useState(initial.messages);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, startBusy] = useTransition();
  const [sound, setSound] = useState(true);

  const listRef = useRef(null);
  const lastId = useRef(initial.messages.at(-1)?.id || 0);
  const chatRef = useRef(initial.chat?.id || 0);
  const statusRef = useRef(initial.status);
  const qRef = useRef("");
  const unreadRef = useRef(initial.unread);
  const soundRef = useRef(true);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  const scrollToEnd = (force) => {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (force || near) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
  };

  const merge = (incoming) =>
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      if (!add.length) return prev;
      lastId.current = Math.max(lastId.current, ...add.map((m) => m.id));
      return [...prev, ...add];
    });

  const fetchState = useCallback(async ({ chatId = chatRef.current, after = lastId.current } = {}) => {
    const p = new URLSearchParams({ status: statusRef.current, q: qRef.current, chat: String(chatId || 0), after: String(after) });
    const res = await fetch(`/adminportal/api/live-chat?${p}`, { cache: "no-store" });
    if (res.status === 401) { window.location.href = "/adminportal?expired=1"; return null; }
    return res.ok ? res.json() : null;
  }, []);

  const applyLists = (data) => {
    setChats(data.chats);
    setCounts(data.counts);
    if (data.unread > unreadRef.current && soundRef.current) ping();
    unreadRef.current = data.unread;
    window.dispatchEvent(new CustomEvent("admin:livechat-unread", { detail: data.unread }));
    document.title = data.unread > 0 ? `(${data.unread}) Website chat` : "Website chat";
  };

  // Poll while the tab is visible
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const data = await fetchState();
        if (!data || stop) return;
        applyLists(data);
        if (chatRef.current && data.chat?.id === chatRef.current) {
          setChat(data.chat);
          if (data.messages.length) { merge(data.messages); scrollToEnd(false); }
        } else if (chatRef.current && data.missing) {
          chatRef.current = 0; setChat(null); setMessages([]);
        }
      } catch {}
    };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", tick); document.title = "Website chat"; };
  }, [fetchState]);

  useEffect(() => { scrollToEnd(true); }, []);

  const syncUrl = (chatId) => {
    const p = new URLSearchParams();
    if (statusRef.current === "closed") p.set("status", "closed");
    if (chatId) p.set("chat", String(chatId));
    history.replaceState(null, "", `/adminportal/live-chat${p.size ? `?${p}` : ""}`);
  };

  const openChat = async (id) => {
    setError(""); setNotice("");
    chatRef.current = id;
    lastId.current = 0;
    setMessages([]);
    syncUrl(id);
    const data = await fetchState({ chatId: id, after: 0 });
    if (!data || chatRef.current !== id) return;
    applyLists(data);
    setChat(data.chat);
    setMessages(data.messages);
    lastId.current = data.messages.at(-1)?.id || 0;
    scrollToEnd(true);
  };

  const closeRoom = () => { chatRef.current = 0; setChat(null); setMessages([]); syncUrl(0); };

  const switchStatus = async (s) => {
    if (s === statusRef.current) return;
    statusRef.current = s;
    setStatus(s);
    syncUrl(chatRef.current);
    const data = await fetchState({ after: lastId.current });
    if (data) applyLists(data);
  };

  const searchTimer = useRef(null);
  const onSearch = (v) => {
    setQ(v);
    qRef.current = v;
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => { const d = await fetchState(); if (d) applyLists(d); }, 300);
  };

  const send = () => {
    const body = text.trim();
    if (!body || busy || !chat) return;
    setError("");
    startBusy(async () => {
      const res = await sendLiveReply(chat.id, body, lastId.current);
      if (!res.ok) { setError(res.message); return; }
      setText("");
      merge(res.messages);
      scrollToEnd(true);
    });
  };

  const changeStatus = (s) =>
    startBusy(async () => {
      setError(""); setNotice("");
      const res = await setLiveChatStatus(chat.id, s);
      if (!res.ok) { setError(res.message); return; }
      const data = await fetchState();
      if (data) { applyLists(data); setChat(data.chat); merge(data.messages); scrollToEnd(true); }
    });

  const toEnquiry = () =>
    startBusy(async () => {
      setError(""); setNotice("");
      const res = await saveLiveChatAsEnquiry(chat.id);
      if (!res.ok) { setError(res.message); return; }
      setChat((c) => ({ ...c, enquiryId: res.enquiryId }));
      setNotice(res.message);
    });

  const remove = () => {
    if (!window.confirm(`Delete the chat with ${chat.name}? The whole conversation is removed permanently.`)) return;
    startBusy(async () => {
      const res = await deleteLiveChat(chat.id);
      if (!res.ok) { setError(res.message); return; }
      closeRoom();
      const data = await fetchState({ chatId: 0 });
      if (data) applyLists(data);
    });
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  };

  let lastDay = "";
  return (
    <div className={`a-chat a-live${chat ? " has-chat" : ""}`}>
      <aside className="a-chat__people a-live__list" aria-label="Website chats">
        <div className="a-live__tools">
          <div className="a-tabs a-tabs--small" role="tablist">
            <button type="button" role="tab" aria-selected={status === "open"} className={status === "open" ? "active" : undefined} onClick={() => switchStatus("open")}>
              Open <span className="a-live__count">{counts.open}</span>
            </button>
            <button type="button" role="tab" aria-selected={status === "closed"} className={status === "closed" ? "active" : undefined} onClick={() => switchStatus("closed")}>
              Closed <span className="a-live__count">{counts.closed}</span>
            </button>
          </div>
          <input type="search" className="a-live__search" value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Search name or email" aria-label="Search chats" />
        </div>

        {chats.length === 0 && (
          <div className="a-live__none">
            <AIcon name="chat" size={26} />
            <p>{q ? "No chats match your search." : status === "open" ? "No open chats. New conversations from the website appear here." : "No closed chats yet."}</p>
          </div>
        )}
        {chats.map((c) => (
          <button key={c.id} type="button" className={`a-chat__person a-live__item${chat?.id === c.id ? " active" : ""}${c.unread ? " unread" : ""}`} onClick={() => openChat(c.id)}>
            <span className="a-avatar" aria-hidden="true">{initials(c.name)}</span>
            <span className="a-chat__pname">
              <span className="a-live__row"><strong>{c.name}</strong><small className="a-live__time">{timeAgo(c.lastAt)}</small></span>
              <small className="a-live__preview">{c.preview || c.email}</small>
            </span>
            {c.unread > 0 && <span className="a-badge" aria-label={`${c.unread} unread`}>{c.unread}</span>}
          </button>
        ))}
        <label className="a-live__sound">
          <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Sound for new messages
        </label>
      </aside>

      {!chat ? (
        <section className="a-chat__room a-live__placeholder">
          <div className="a-chat__empty">
            <AIcon name="chat" size={34} />
            <p><strong>Select a conversation</strong><br />Visitors start chats from the chat button on every page of the website.</p>
          </div>
        </section>
      ) : (
        <section className="a-chat__room">
          <header className="a-chat__head a-live__head">
            <div className="a-live__who">
              <button type="button" className="a-btn a-btn--ghost a-btn--sm a-live__back" onClick={closeRoom} aria-label="Back to chats">←</button>
              <span className="a-avatar" aria-hidden="true">{initials(chat.name)}</span>
              <div>
                <strong>{chat.name}</strong>{" "}
                <span className={`a-pill${chat.status === "open" ? " a-pill--ok" : ""}`}>{chat.status === "open" ? "Open" : "Closed"}</span>
                <div className="a-live__contact a-small">
                  <a href={`mailto:${chat.email}`}><AIcon name="mail" size={14} /> {chat.email}</a>
                  {chat.phone && <a href={`tel:${chat.phone.replace(/[^\d+]/g, "")}`}><AIcon name="phone" size={14} /> {chat.phone}</a>}
                  {chat.page && <a href={chat.page} target="_blank" rel="noopener"><AIcon name="external" size={14} /> {chat.page}</a>}
                  <span className="a-muted">Started {fullFmt.format(new Date(chat.createdAt))}</span>
                </div>
              </div>
            </div>
            <div className="a-live__actions">
              {canEnquiry && (chat.enquiryId
                ? <Link href={`/adminportal/enquiries/${chat.enquiryId}`} className="a-btn a-btn--ghost a-btn--sm"><AIcon name="inbox" size={15} /> View enquiry</Link>
                : <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={toEnquiry} disabled={busy}><AIcon name="inbox" size={15} /> Save as enquiry</button>)}
              {chat.status === "open"
                ? <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => changeStatus("closed")} disabled={busy}><AIcon name="check" size={15} /> Close chat</button>
                : <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => changeStatus("open")} disabled={busy}><AIcon name="history" size={15} /> Reopen</button>}
              {canDelete && <button type="button" className="a-btn a-btn--danger a-btn--sm" onClick={remove} disabled={busy} aria-label="Delete chat"><AIcon name="trash" size={15} /></button>}
            </div>
          </header>

          <div className="a-chat__list" ref={listRef} aria-live="polite">
            {messages.map((m) => {
              const day = dayLabel(m.at);
              const showDay = day !== lastDay;
              lastDay = day;
              const time = <time dateTime={m.at}>{timeFmt.format(new Date(m.at))}</time>;
              let row;
              if (m.from === "bot") {
                const { text: t, links } = parseBotMessage(m.body);
                row = (
                  <div className="a-live__bot">
                    <span className="a-live__botlabel"><AIcon name="chat" size={12} /> Assistant · {timeFmt.format(new Date(m.at))}</span>
                    <p>{t}</p>
                    {links.length > 0 && <div className="a-live__links">{links.map((l) => <span key={l.href + l.label}>{l.label}</span>)}</div>}
                  </div>
                );
              } else if (m.from === "visitor") {
                row = (
                  <div className="a-msg">
                    <span className="a-avatar a-avatar--sm" aria-hidden="true">{initials(chat.name)}</span>
                    <div className="a-msg__bubble"><span className="a-msg__name">{chat.name}</span><p>{m.body}</p>{time}</div>
                  </div>
                );
              } else {
                const mine = m.adminId === me.id;
                row = (
                  <div className="a-msg a-msg--mine">
                    <div className="a-msg__bubble">
                      {!mine && <span className="a-msg__name a-live__teamname">{m.name}</span>}
                      <p>{m.body}</p>{time}
                    </div>
                  </div>
                );
              }
              return <div key={m.id}>{showDay && <div className="a-chat__day"><span>{day}</span></div>}{row}</div>;
            })}
          </div>

          <form className="a-chat__compose" onSubmit={(e) => { e.preventDefault(); send(); }}>
            {error && <div className="a-alert a-alert--err" role="alert">{error}</div>}
            {notice && <div className="a-alert a-alert--ok" role="status">{notice}</div>}
            {chat.status === "open" ? (
              <>
                <div className="a-live__quick">
                  {QUICK.map((t) => <button key={t} type="button" onClick={() => setText((x) => (x ? `${x} ${t}` : t))}>{t}</button>)}
                </div>
                <div className="a-chat__inputrow">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} rows={1} maxLength={2000}
                    placeholder={`Reply to ${chat.name}…`} aria-label="Reply" />
                  <button type="submit" className="a-btn a-btn--primary" disabled={busy || !text.trim()}><AIcon name="send" size={16} /> Send</button>
                </div>
                <small className="a-hint">Enter to send · Shift + Enter for a new line · the visitor sees your first name ({me.name.split(" ")[0]})</small>
              </>
            ) : (
              <p className="a-muted a-small a-live__closednote">This chat is closed. <button type="button" className="a-linkbtn" onClick={() => changeStatus("open")} disabled={busy}>Reopen it</button> to reply.</p>
            )}
          </form>
        </section>
      )}
    </div>
  );
}
