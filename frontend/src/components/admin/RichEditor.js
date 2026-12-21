"use client";
import { useRef, useState } from "react";
import { RichText, readingMinutes } from "@backend/lib/richtext";

const TOOLS = [
  { label: "H2", title: "Heading", line: "## " },
  { label: "H3", title: "Sub-heading", line: "### " },
  { label: "B", title: "Bold", wrap: ["**", "**"], cls: "b" },
  { label: "I", title: "Italic", wrap: ["*", "*"], cls: "i" },
  { label: "• List", title: "Bullet list", line: "- " },
  { label: "1. List", title: "Numbered list", line: "1. " },
  { label: "“ Quote", title: "Quote", line: "> " },
  { label: "Link", title: "Link", link: true },
  { label: "Image", title: "Image", image: true },
];

/** Textarea with a formatting toolbar and a live preview of how the post will look. */
export default function RichEditor({ name, defaultValue = "", rows = 18, required }) {
  const [value, setValue] = useState(defaultValue);
  const [tab, setTab] = useState("write");
  const ref = useRef(null);

  const apply = (tool) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e);
    let insert = sel;
    let cursor = null;
    if (tool.wrap) {
      insert = `${tool.wrap[0]}${sel || "text"}${tool.wrap[1]}`;
    } else if (tool.line) {
      const lineStart = value.lastIndexOf("\n", s - 1) + 1;
      const next = value.slice(0, lineStart) + tool.line + value.slice(lineStart);
      setValue(next);
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(e + tool.line.length, e + tool.line.length); });
      el.parentElement.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    } else if (tool.link) {
      const url = window.prompt("Link address (https://… or a page like /contact):", "https://");
      if (!url) return;
      insert = `[${sel || "link text"}](${url})`;
    } else if (tool.image) {
      const url = window.prompt("Image address (https://…):", "https://");
      if (!url) return;
      insert = `\n![${sel || "Image description"}](${url})\n`;
    }
    const next = value.slice(0, s) + insert + value.slice(e);
    cursor = s + insert.length;
    setValue(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(cursor, cursor); });
    el.parentElement.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const words = value.split(/\s+/).filter(Boolean).length;

  return (
    <div className="a-rich">
      <div className="a-rich__bar">
        <div className="a-tabs a-tabs--small" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "write"} className={tab === "write" ? "active" : ""} onClick={() => setTab("write")}>Write</button>
          <button type="button" role="tab" aria-selected={tab === "preview"} className={tab === "preview" ? "active" : ""} onClick={() => setTab("preview")}>Preview</button>
        </div>
        {tab === "write" && (
          <div className="a-rich__tools">
            {TOOLS.map((t) => (
              <button type="button" key={t.label} title={t.title} className={t.cls ? `a-rich__${t.cls}` : undefined} onClick={() => apply(t)}>{t.label}</button>
            ))}
          </div>
        )}
      </div>
      <textarea
        ref={ref}
        id={name}
        name={name}
        rows={rows}
        value={value}
        required={required}
        onChange={(e) => setValue(e.target.value)}
        hidden={tab !== "write"}
        className="a-rich__input"
      />
      {tab === "preview" && (
        <div className="a-rich__preview">
          {value.trim() ? <RichText source={value} /> : <p className="a-muted">Nothing to preview yet.</p>}
        </div>
      )}
      <small className="a-hint">
        {words} words · about {readingMinutes(value)} min read · Leave a blank line between paragraphs. Use the buttons above for headings, lists and links.
      </small>
    </div>
  );
}
