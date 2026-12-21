// Tiny, safe formatter for blog posts (used on the website and in the admin preview).
// Supported:  ## Heading   ### Sub-heading   - bullet   1. numbered   > quote   ![alt](image-url)
//             **bold**   *italic*   `code`   [link text](https://… or /page)   [[form:slug]] (a form from Admin → Forms)
// It builds React elements – never raw HTML – so content can't inject scripts.

import { Fragment } from "react";

const SAFE_URL = /^(https?:\/\/|\/(?!\/)|mailto:|#)/i;
const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

export function headingId(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

function inline(text, keyPrefix) {
  return String(text)
    .split(INLINE)
    .filter((part) => part !== "")
    .map((part, i) => {
      const key = `${keyPrefix}-${i}`;
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={key}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={key}>{part.slice(1, -1)}</code>;
      const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (link) {
        const [, label, href] = link;
        if (!SAFE_URL.test(href)) return <Fragment key={key}>{label}</Fragment>;
        const external = /^https?:\/\//i.test(href);
        return (
          <a key={key} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {label}
          </a>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
      return <Fragment key={key}>{part}</Fragment>;
    });
}

/** Splits text into blocks: [{ type, text | items | src, alt }] */
export function parseBlocks(source) {
  const blocks = [];
  const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    let m;
    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) {
      flushPara(); flushList();
      blocks.push({ type: m[1].length === 2 ? "h2" : "h3", text: m[2] });
    } else if ((m = line.match(/^\[\[form:([a-z0-9-]{1,80})\]\]$/))) {
      flushPara(); flushList();
      blocks.push({ type: "form", slug: m[1] });
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
      flushPara(); flushList();
      if (SAFE_URL.test(m[2])) blocks.push({ type: "img", alt: m[1], src: m[2] });
    } else if ((m = line.match(/^[-*]\s+(.+)$/))) {
      flushPara();
      if (list?.type !== "ul") { flushList(); list = { type: "ul", items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\d+[.)]\s+(.+)$/))) {
      flushPara();
      if (list?.type !== "ol") { flushList(); list = { type: "ol", items: [] }; }
      list.items.push(m[1]);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flushPara(); flushList();
      const last = blocks[blocks.length - 1];
      if (last?.type === "quote") last.text += " " + m[1];
      else blocks.push({ type: "quote", text: m[1] });
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara(); flushList();
  return blocks;
}

export function tableOfContents(source) {
  return parseBlocks(source)
    .filter((b) => b.type === "h2")
    .map((b) => ({ id: headingId(b.text), text: b.text.replace(/[*`]/g, "") }));
}

export function readingMinutes(source) {
  const words = String(source || "").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** renderForm(slug) returns the element for a [[form:slug]] line (the website passes the real form; the admin preview a placeholder). */
export function RichText({ source, className = "prose", renderForm }) {
  return (
    <div className={className}>
      {parseBlocks(source).map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "h2": return <h2 key={k} id={headingId(b.text)}>{inline(b.text, k)}</h2>;
          case "h3": return <h3 key={k}>{inline(b.text, k)}</h3>;
          case "ul": return <ul key={k}>{b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}</ul>;
          case "ol": return <ol key={k}>{b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}</ol>;
          case "quote": return <blockquote key={k}>{inline(b.text, k)}</blockquote>;
          case "form": return renderForm ? <Fragment key={k}>{renderForm(b.slug)}</Fragment> : <p key={k} className="rt-form-placeholder">📝 Form: {b.slug}</p>;
          // eslint-disable-next-line @next/next/no-img-element
          case "img": return <figure key={k}><img src={b.src} alt={b.alt} loading="lazy" />{b.alt && <figcaption>{b.alt}</figcaption>}</figure>;
          default: return <p key={k}>{inline(b.text, k)}</p>;
        }
      })}
    </div>
  );
}
