"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import AIcon from "./AIcon";

/**
 * One menu: add links from the site or your own, switch each one on/off, rename, reorder, remove.
 * Submits as JSON [{ label, href, show }] in a hidden input called `name`.
 * options: [{ group, items: [{ label, href, note }] }] – pages, services, posts… offered in "Add from your site".
 */
export default function MenuEditor({ name, label, items = [], options = [], maxShown = 9, maxItems = 25, hint }) {
  const [list, setList] = useState(() => items.map((i) => ({ ...i, show: i.show !== false })));
  const [pick, setPick] = useState("");
  const [msg, setMsg] = useState("");
  const shown = list.filter((i) => i.show).length;
  const hiddenRef = useRef(null);
  const lastList = useRef(null);
  // Moving or removing links doesn't type into a field: tell the form there are unsaved changes
  useEffect(() => {
    // Compare with the last value (React runs effects twice on mount in development)
    const now = JSON.stringify(list);
    if (lastList.current === null || lastList.current === now) { lastList.current = now; return; }
    lastList.current = now;
    hiddenRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [list]);
  const used = useMemo(() => new Set(list.map((i) => i.href)), [list]);
  const lookup = useMemo(() => new Map(options.flatMap((g) => g.items.map((it) => [it.href, it]))), [options]);

  const update = (i, patch) => setList((l) => l.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i, d) =>
    setList((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const copy = [...l];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const remove = (i) => setList((l) => l.filter((_, j) => j !== i));
  const toggle = (i) => {
    if (!list[i].show && shown >= maxShown) {
      setMsg(`At most ${maxShown} links can be shown here. Hide another link first.`);
      return;
    }
    setMsg("");
    update(i, { show: !list[i].show });
  };
  const add = (item) => {
    if (list.length >= maxItems) return setMsg(`This menu is full (${maxItems} links). Remove a link you don't need.`);
    const show = shown < maxShown;
    setMsg(show ? "" : `Added as hidden: ${maxShown} links are already shown. Switch it on after hiding another.`);
    setList((l) => [...l, { label: item.label.slice(0, 40), href: item.href, show }]);
  };
  const addPicked = () => {
    const item = lookup.get(pick);
    if (!item) return;
    if (used.has(item.href)) return setMsg(`“${item.label}” is already in this menu.`);
    add(item);
    setPick("");
  };

  return (
    <div className="a-menued">
      <div className="a-menued__head">
        <span className="a-label">{label}</span>
        <span className={`a-small ${shown > maxShown ? "a-text-err" : "a-muted"}`}>{shown} shown · {list.length - shown} hidden · max {maxShown} shown</span>
      </div>
      {hint && <p className="a-hint">{hint}</p>}
      <input type="hidden" ref={hiddenRef} name={name} value={JSON.stringify(list.filter((i) => i.label.trim() || i.href.trim()))} />

      {list.length === 0 ? (
        <p className="a-menued__empty">No links yet. Add one below.</p>
      ) : (
        <ol className="a-menued__list">
          {list.map((it, i) => {
            const target = lookup.get(it.href);
            return (
              <li key={i} className={`a-menued__row${it.show ? "" : " is-hidden"}`}>
                <label className="a-switch a-switch--sm" title={it.show ? "Shown on the website. Click to hide." : "Hidden. Click to show on the website."}>
                  <input type="checkbox" checked={it.show} onChange={() => toggle(i)} aria-label={`Show “${it.label || `link ${i + 1}`}” in the ${label}`} />
                  <span className="a-switch__track" aria-hidden="true" />
                </label>
                <input aria-label={`Link ${i + 1} label`} placeholder="Label, e.g. About" value={it.label} maxLength={40} onChange={(e) => update(i, { label: e.target.value })} />
                <div className="a-menued__href">
                  <input aria-label={`Link ${i + 1} address`} placeholder="/about or https://…" value={it.href} maxLength={300} onChange={(e) => update(i, { href: e.target.value.trim() })} />
                  {target?.note && <span className="a-pill a-pill--warn" title="The page itself isn't live yet, so the link shows a 'not found' page.">{target.note.replace(/[()\s]/g, "")}</span>}
                </div>
                <div className="a-menued__btns">
                  <button type="button" className="a-iconbtn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move “${it.label}” up`} title="Move up"><AIcon name="up" size={15} /></button>
                  <button type="button" className="a-iconbtn" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Move “${it.label}” down`} title="Move down"><AIcon name="down" size={15} /></button>
                  <button type="button" className="a-iconbtn a-iconbtn--danger" onClick={() => remove(i)} aria-label={`Remove “${it.label}”`} title="Remove from this menu"><AIcon name="trash" size={15} /></button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {msg && <p className="a-menued__msg" role="status">{msg}</p>}

      <div className="a-menued__add" data-no-dirty>
        <label className="sr-only" htmlFor={`${name}-pick`}>Add a page to the {label}</label>
        <select id={`${name}-pick`} value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Add from your site…</option>
          {options.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.items.map((it) => (
                <option key={it.href} value={it.href} disabled={used.has(it.href)}>
                  {it.label}{it.note || ""}{used.has(it.href) ? " ✓ in menu" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="button" className="a-btn a-btn--primary a-btn--sm" onClick={addPicked} disabled={!pick}><AIcon name="plus" size={15} /> Add</button>
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => add({ label: "", href: "" })}><AIcon name="plus" size={15} /> Custom link</button>
      </div>
    </div>
  );
}
