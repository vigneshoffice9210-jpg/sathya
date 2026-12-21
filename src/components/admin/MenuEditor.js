"use client";
import { useState } from "react";
import AIcon from "./AIcon";

/**
 * Edit a list of menu links: add, remove, rename, reorder.
 * Submits as JSON in a hidden input called `name`.
 * pages: [{ label, href }] suggestions shown in the link picker.
 */
export default function MenuEditor({ name, label, items = [], pages = [], max = 12, hint }) {
  const [list, setList] = useState(items.length ? items : [{ label: "", href: "" }]);
  const listId = `${name}-pages`;

  const update = (i, key, v) => setList((l) => l.map((it, j) => (j === i ? { ...it, [key]: v } : it)));
  const move = (i, d) =>
    setList((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const copy = [...l];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const remove = (i) => setList((l) => l.filter((_, j) => j !== i));
  const add = () => setList((l) => (l.length >= max ? l : [...l, { label: "", href: "" }]));
  const pickPage = (i, href) => {
    const page = pages.find((p) => p.href === href);
    setList((l) => l.map((it, j) => (j === i ? { label: it.label || page?.label || "", href } : it)));
  };

  return (
    <div className="a-menued">
      <div className="a-menued__head">
        <span className="a-label">{label}</span>
        <span className="a-muted a-small">{list.length}/{max} links</span>
      </div>
      {hint && <p className="a-hint">{hint}</p>}
      <input type="hidden" name={name} value={JSON.stringify(list.filter((i) => i.label.trim() || i.href.trim()))} />
      <datalist id={listId}>
        {pages.map((p) => <option key={p.href} value={p.href}>{p.label}</option>)}
      </datalist>
      <ol className="a-menued__list">
        {list.map((it, i) => (
          <li key={i} className="a-menued__row">
            <span className="a-menued__num">{i + 1}</span>
            <input aria-label={`Link ${i + 1} label`} placeholder="Label, e.g. About" value={it.label} maxLength={40} onChange={(e) => update(i, "label", e.target.value)} />
            <input aria-label={`Link ${i + 1} address`} placeholder="/about or https://…" value={it.href} maxLength={300} list={listId}
              onChange={(e) => (pages.some((p) => p.href === e.target.value) ? pickPage(i, e.target.value) : update(i, "href", e.target.value))} />
            <div className="a-menued__btns">
              <button type="button" className="a-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move link ${i + 1} up`} title="Move up"><AIcon name="up" size={15} /></button>
              <button type="button" className="a-iconbtn" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move link ${i + 1} down`} title="Move down"><AIcon name="down" size={15} /></button>
              <button type="button" className="a-iconbtn a-iconbtn--danger" onClick={() => remove(i)} aria-label={`Remove link ${i + 1}`} title="Remove"><AIcon name="trash" size={15} /></button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={add} disabled={list.length >= max}>
        <AIcon name="plus" size={15} /> Add link
      </button>
    </div>
  );
}
