"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { sendChatMessage } from "@backend/actions/chat-actions";
import { initials } from "@backend/lib/format";
import { roleLabel } from "@backend/lib/permissions";
import AIcon from "./AIcon";

const POLL_MS = 4000;
const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function dayLabel(iso) {
  const d = dayFmt.format(new Date(iso));
  if (d === dayFmt.format(new Date())) return "Today";
  if (d === dayFmt.format(new Date(Date.now() - 86400000))) return "Yesterday";
  return d;
}

export default function ChatApp({ me, initialConversations, initialConv, initialMessages }) {
  const [conv, setConv] = useState(initialConv);
  const [conversations, setConversations] = useState(initialConversations);
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, startSending] = useTransition();
  const listRef = useRef(null);
  const lastId = useRef(initialMessages.at(-1)?.id || 0);
  const convRef = useRef(initialConv);

  const current = conversations.find((c) => c.key === conv) || conversations[0];

  const announceUnread = (list) =>
    window.dispatchEvent(new CustomEvent("admin:chat-unread", { detail: list.reduce((s, c) => s + (c.key === convRef.current ? 0 : c.unread), 0) }));

  const scrollToEnd = (force) => {
    const el = listRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (force || nearBottom) requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
  };

  const merge = (incoming) =>
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const add = incoming.filter((m) => !seen.has(m.id));
      if (!add.length) return prev;
      lastId.current = Math.max(lastId.current, ...add.map((m) => m.id));
      return [...prev, ...add];
    });

  const poll = useCallback(async (key, after) => {
    const res = await fetch(`/adminportal/api/chat?c=${encodeURIComponent(key)}&after=${after}`, { cache: "no-store" });
    if (res.status === 401) { window.location.href = "/adminportal?expired=1"; return null; }
    if (!res.ok) return null;
    return res.json();
  }, []);

  // Poll for new messages while the tab is visible
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const data = await poll(convRef.current, lastId.current);
        if (!data || stop) return;
        if (data.messages.length) { merge(data.messages); scrollToEnd(false); }
        setConversations(data.conversations);
        announceUnread(data.conversations);
      } catch {}
    };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [poll]);

  useEffect(() => { scrollToEnd(true); }, []);

  const openConversation = async (key) => {
    if (key === conv) return;
    setConv(key);
    convRef.current = key;
    setMessages([]);
    lastId.current = 0;
    setError("");
    history.replaceState(null, "", `/adminportal/chat?c=${encodeURIComponent(key)}`);
    const data = await poll(key, 0);
    if (data && convRef.current === key) {
      setMessages(data.messages);
      lastId.current = data.messages.at(-1)?.id || 0;
      setConversations(data.conversations);
      announceUnread(data.conversations);
      scrollToEnd(true);
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body || sending) return;
    setError("");
    startSending(async () => {
      const res = await sendChatMessage(conv, body);
      if (!res.ok) { setError(res.message); return; }
      setText("");
      merge([res.message]);
      scrollToEnd(true);
    });
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  let lastDay = "";
  return (
    <div className="a-chat">
      <aside className="a-chat__people" aria-label="Conversations">
        {conversations.map((c) => (
          <button key={c.key} type="button" className={`a-chat__person${c.key === conv ? " active" : ""}`} onClick={() => openConversation(c.key)}>
            <span className={`a-avatar${c.key === "team" ? " a-avatar--team" : ""}`} aria-hidden="true">
              {c.key === "team" ? <AIcon name="users" size={16} /> : initials(c.name)}
            </span>
            <span className="a-chat__pname">
              <strong>{c.key === "team" ? "Team channel" : c.name}</strong>
              <small>{c.key === "team" ? "Everyone on the team" : roleLabel(c.role)}</small>
            </span>
            {c.unread > 0 && c.key !== conv && <span className="a-badge">{c.unread}</span>}
          </button>
        ))}
        {conversations.length === 1 && <p className="a-muted a-small a-chat__solo">Add team members under “Team members” to chat with them privately.</p>}
      </aside>

      <section className="a-chat__room">
        <header className="a-chat__head">
          <strong>{current?.key === "team" ? "Team channel" : current?.name}</strong>
          <span className="a-muted a-small">{current?.key === "team" ? "Visible to everyone with admin access" : "Private conversation"}</span>
        </header>
        <div className="a-chat__list" ref={listRef} aria-live="polite">
          {messages.length === 0 && (
            <div className="a-chat__empty">
              <AIcon name="chat" size={30} />
              <p>No messages yet. Say hello{current?.key === "team" ? " to the team" : ""}!</p>
            </div>
          )}
          {messages.map((m) => {
            const day = dayLabel(m.at);
            const showDay = day !== lastDay;
            lastDay = day;
            return (
              <div key={m.id}>
                {showDay && <div className="a-chat__day"><span>{day}</span></div>}
                <div className={`a-msg${m.mine ? " a-msg--mine" : ""}`}>
                  {!m.mine && <span className="a-avatar a-avatar--sm" aria-hidden="true">{initials(m.senderName)}</span>}
                  <div className="a-msg__bubble">
                    {!m.mine && <span className="a-msg__name">{m.senderName}</span>}
                    <p>{m.body}</p>
                    <time dateTime={m.at}>{timeFmt.format(new Date(m.at))}</time>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <form className="a-chat__compose" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {error && <div className="a-alert a-alert--err" role="alert">{error}</div>}
          <div className="a-chat__inputrow">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={2000}
              placeholder={`Message ${current?.key === "team" ? "the team" : current?.name || ""}…`}
              aria-label="Message"
            />
            <button type="submit" className="a-btn a-btn--primary" disabled={sending || !text.trim()} aria-label="Send message">
              <AIcon name="send" size={16} /> Send
            </button>
          </div>
          <small className="a-hint">Enter to send · Shift + Enter for a new line · signed in as {me.name}</small>
        </form>
      </section>
    </div>
  );
}
