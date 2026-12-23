"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import AIcon from "./AIcon";
import ActionForm from "./ActionForm";
import Tabs from "./Tabs";
import CopyButton from "./CopyButton";
import DynamicForm from "@/components/site/DynamicForm";
import { saveFormAction } from "@backend/actions/forms-actions";
import {
  DATE_RULES, FIELD_TYPES, LIMITS, PATTERNS, PHONE_MODES, hasLength, hasOptions, isInput, keyFromLabel, newField, normalizeFields, slugify,
} from "@backend/lib/form-builder";

const TABS = [
  { id: "questions", label: "Questions", icon: "layers" },
  { id: "after", label: "After sending & emails", icon: "mail" },
];

/** One editable field card. */
function FieldCard({ f, index, count, open, onToggle, onChange, onMove, onCopy, onRemove, labelRef }) {
  const type = FIELD_TYPES[f.type];
  const input = isInput(f);
  const set = (patch) => onChange({ ...f, ...patch });
  const id = (p) => `fb-${index}-${p}`;
  return (
    <li className={`fb-card${open ? " is-open" : ""}`}>
      <div className="fb-card__head">
        <button type="button" className="fb-card__toggle" onClick={onToggle} aria-expanded={open}>
          <span className="fb-card__icon"><AIcon name={type.icon} size={16} /></span>
          <span className="fb-card__title">
            <strong>{f.label || <em className="a-muted">No label yet</em>}</strong>
            <span className="a-muted a-small">{type.label}{input && f.required ? " · required" : input ? " · optional" : ""}{f.width === "half" ? " · half width" : ""}</span>
          </span>
        </button>
        <div className="fb-card__tools">
          <button type="button" className="a-icon-btn" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move “${f.label}” up`} title="Move up"><AIcon name="up" size={16} /></button>
          <button type="button" className="a-icon-btn" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move “${f.label}” down`} title="Move down"><AIcon name="down" size={16} /></button>
          <button type="button" className="a-icon-btn" onClick={onCopy} aria-label={`Duplicate “${f.label}”`} title="Duplicate"><AIcon name="copy" size={16} /></button>
          <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={onRemove} aria-label={`Delete “${f.label}”`} title="Delete"><AIcon name="trash" size={16} /></button>
        </div>
      </div>

      {open && (
        <div className="fb-card__body">
          <div className="a-field">
            <label htmlFor={id("label")}>{f.type === "paragraph" ? "Text" : f.type === "heading" ? "Heading" : f.type === "checkbox" ? "Text next to the tick box" : "Question / label"}</label>
            {f.type === "paragraph" || f.type === "checkbox" ? (
              <textarea id={id("label")} ref={labelRef} rows={2} maxLength={f.type === "paragraph" ? 1000 : LIMITS.label} value={f.label} onChange={(e) => set({ label: e.target.value })} />
            ) : (
              <input id={id("label")} ref={labelRef} maxLength={LIMITS.label} value={f.label} onChange={(e) => set({ label: e.target.value, ...(f._auto && { key: keyFromLabel(e.target.value) }) })} />
            )}
          </div>

          {input && (
            <>
              <div className="a-form__row">
                <label className="a-switch">
                  <input type="checkbox" checked={Boolean(f.required)} onChange={(e) => set({ required: e.target.checked })} />
                  <span className="a-switch__track" aria-hidden="true" />
                  <span>{f.type === "checkbox" ? "Must be ticked to send" : "Required"}</span>
                </label>
                {f.type !== "checkbox" && (
                  <div className="a-field">
                    <label htmlFor={id("width")}>Width</label>
                    <select id={id("width")} value={f.width || "full"} onChange={(e) => set({ width: e.target.value })}>
                      <option value="full">Full width</option>
                      <option value="half">Half width (two side by side)</option>
                    </select>
                  </div>
                )}
              </div>

              {hasOptions(f.type) && (
                <div className="a-field">
                  <label htmlFor={id("options")}>Options <span className="a-muted a-small">(one per line)</span></label>
                  <textarea id={id("options")} rows={Math.min(8, Math.max(3, (f.options || []).length + 1))} value={(f.options || []).join("\n")}
                    onChange={(e) => set({ options: e.target.value.split("\n").slice(0, LIMITS.options) })} />
                </div>
              )}

              {!["select", "radio", "checkboxes", "checkbox", "date"].includes(f.type) && (
                <div className="a-field">
                  <label htmlFor={id("ph")}>Placeholder <span className="a-muted a-small">(example shown inside the empty box)</span></label>
                  <input id={id("ph")} maxLength={LIMITS.placeholder} value={f.placeholder || ""} onChange={(e) => set({ placeholder: e.target.value })} />
                </div>
              )}
              {f.type === "select" && (
                <div className="a-field">
                  <label htmlFor={id("ph")}>First line of the dropdown</label>
                  <input id={id("ph")} maxLength={LIMITS.placeholder} placeholder="Select an option" value={f.placeholder || ""} onChange={(e) => set({ placeholder: e.target.value })} />
                </div>
              )}

              <div className="a-field">
                <label htmlFor={id("help")}>Help text <span className="a-muted a-small">(optional, shown under the field)</span></label>
                <input id={id("help")} maxLength={LIMITS.help} value={f.help || ""} onChange={(e) => set({ help: e.target.value })} />
              </div>

              <fieldset className="a-fieldset fb-rules">
                <legend>Validation</legend>
                {f.type === "email" && <p className="a-hint">Checked to be a real email address format (name@domain.com).</p>}
                {f.type === "url" && <p className="a-hint">Must be a full link starting with http:// or https://</p>}
                {f.type === "checkbox" && <p className="a-hint">{f.required ? "Visitors must tick it to send the form." : "Optional tick box."}</p>}
                {f.type === "select" || f.type === "radio" ? <p className="a-hint">Only the options above are accepted.</p> : null}
                {hasLength(f.type) && (
                  <div className="a-form__row">
                    <div className="a-field"><label htmlFor={id("min")}>Min characters</label><input id={id("min")} type="number" min="0" value={f.minLength ?? ""} onChange={(e) => set({ minLength: e.target.value })} /></div>
                    <div className="a-field"><label htmlFor={id("max")}>Max characters</label><input id={id("max")} type="number" min="1" max={f.type === "textarea" ? LIMITS.textarea : LIMITS.text} value={f.maxLength ?? ""} onChange={(e) => set({ maxLength: e.target.value })} /></div>
                  </div>
                )}
                {f.type === "checkboxes" && (
                  <div className="a-form__row">
                    <div className="a-field"><label htmlFor={id("min")}>Choose at least</label><input id={id("min")} type="number" min="1" value={f.minLength ?? ""} onChange={(e) => set({ minLength: e.target.value })} /></div>
                    <div className="a-field"><label htmlFor={id("max")}>Choose at most</label><input id={id("max")} type="number" min="1" value={f.maxLength ?? ""} onChange={(e) => set({ maxLength: e.target.value })} /></div>
                  </div>
                )}
                {f.type === "text" && (
                  <div className="a-field">
                    <label htmlFor={id("pattern")}>Allowed characters</label>
                    <select id={id("pattern")} value={f.pattern || ""} onChange={(e) => set({ pattern: e.target.value })}>
                      {Object.entries(PATTERNS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
                    </select>
                  </div>
                )}
                {f.type === "tel" && (
                  <div className="a-field">
                    <label htmlFor={id("phone")}>Accept</label>
                    <select id={id("phone")} value={f.phone || "any"} onChange={(e) => set({ phone: e.target.value })}>
                      {Object.entries(PHONE_MODES).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
                    </select>
                  </div>
                )}
                {f.type === "date" && (
                  <div className="a-field">
                    <label htmlFor={id("date")}>Allowed dates</label>
                    <select id={id("date")} value={f.dateRule || "any"} onChange={(e) => set({ dateRule: e.target.value })}>
                      {Object.entries(DATE_RULES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                )}
                {f.type === "number" && (
                  <>
                    <div className="a-form__row">
                      <div className="a-field"><label htmlFor={id("nmin")}>Lowest allowed</label><input id={id("nmin")} type="number" value={f.min ?? ""} onChange={(e) => set({ min: e.target.value })} /></div>
                      <div className="a-field"><label htmlFor={id("nmax")}>Highest allowed</label><input id={id("nmax")} type="number" value={f.max ?? ""} onChange={(e) => set({ max: e.target.value })} /></div>
                    </div>
                    <label className="a-check"><input type="checkbox" checked={Boolean(f.integer)} onChange={(e) => set({ integer: e.target.checked })} /> Whole numbers only</label>
                  </>
                )}
                {f.type === "textarea" && (
                  <div className="a-field"><label htmlFor={id("rows")}>Box height (lines)</label><input id={id("rows")} type="number" min="2" max="15" value={f.rows ?? 5} onChange={(e) => set({ rows: e.target.value })} /></div>
                )}
              </fieldset>

              <details className="fb-adv">
                <summary>Advanced: field name</summary>
                <div className="a-field">
                  <label htmlFor={id("key")}>Field name</label>
                  <input id={id("key")} value={f.key} maxLength={40} pattern="[a-z][a-z0-9_]*" onChange={(e) => set({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""), _auto: false })} />
                  <small className="a-hint">Used in CSV exports and as <code>{`{${f.key}}`}</code> in email texts. Lower-case letters, numbers and _. Changing it on a form that already has submissions starts a new column.</small>
                </div>
              </details>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export default function FormBuilder({ form, siteUrl, isNew = false }) {
  const [meta, setMeta] = useState({ name: form.name, slug: form.slug, title: form.title, description: form.description, submit_label: form.settings.submit_label });
  const [slugTouched, setSlugTouched] = useState(!isNew); // new forms: the address follows the name until you edit it
  const [fields, setFields] = useState(form.fields);
  const [open, setOpen] = useState(() => new Set(form.fields.length <= 3 ? form.fields.map((_, i) => i) : []));
  const [savedSlug, setSavedSlug] = useState(form.slug);
  const hiddenRef = useRef(null);
  const labelRefs = useRef({});
  const focusIndex = useRef(null);
  const lastFields = useRef(null);

  // Changes made with buttons (add, move, delete) also count as "unsaved changes"
  useEffect(() => {
    // Compare with the last value (React runs effects twice on mount in development)
    const now = JSON.stringify(fields);
    if (lastFields.current === null || lastFields.current === now) { lastFields.current = now; return; }
    lastFields.current = now;
    hiddenRef.current?.dispatchEvent(new Event("input", { bubbles: true }));
    if (focusIndex.current != null) {
      const el = labelRefs.current[focusIndex.current];
      el?.focus();
      el?.closest(".fb-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      focusIndex.current = null;
    }
  }, [fields]);

  const taken = () => new Set(fields.map((f) => f.key));
  const update = (i, f) => setFields((list) => list.map((x, j) => (j === i ? f : x)));
  const add = (type) => {
    const f = { ...newField(type, taken()), _auto: true };
    setFields((list) => [...list, f]);
    setOpen((s) => new Set([...s, fields.length]));
    focusIndex.current = fields.length;
  };
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= fields.length) return;
    setFields((list) => {
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setOpen((s) => {
      const n = new Set();
      for (const k of s) n.add(k === i ? j : k === j ? i : k);
      return n;
    });
  };
  const copy = (i) => {
    const src = fields[i];
    const f = { ...src, key: keyFromLabel(src.label, taken()), _auto: false, options: src.options ? [...src.options] : undefined };
    setFields((list) => [...list.slice(0, i + 1), f, ...list.slice(i + 1)]);
    setOpen(new Set([i + 1]));
    focusIndex.current = i + 1;
  };
  const remove = (i) => {
    if (!window.confirm(`Delete the field “${fields[i].label || FIELD_TYPES[fields[i].type].label}”?`)) return;
    setFields((list) => list.filter((_, j) => j !== i));
    setOpen((s) => new Set([...s].filter((k) => k !== i).map((k) => (k > i ? k - 1 : k))));
  };

  const preview = useMemo(() => ({
    slug: "preview",
    title: meta.title,
    description: meta.description,
    fields: normalizeFields(fields).fields,
    settings: { submit_label: meta.submit_label || "Submit", success_message: form.settings.success_message },
  }), [fields, meta.title, meta.description, meta.submit_label, form.settings.success_message]);

  const placeholders = ["form", "site", "name", "first_name", "email", ...fields.filter(isInput).map((f) => f.key)];
  const s = form.settings;
  const pageUrl = `${siteUrl}/forms/${savedSlug}`;

  return (
    <ActionForm action={async (prev, fd) => { const r = await saveFormAction(prev, fd); if (r?.ok && r.slug) setSavedSlug(r.slug); return r; }} submitLabel="Save form" className="a-form fb">
      <input type="hidden" name="id" value={form.id} />
      <input type="hidden" name="fields" value={JSON.stringify(fields.map(({ _auto, ...f }) => f))} ref={hiddenRef} />

      <section className="a-card fb-top">
        <div className="a-form__row">
          <div className="a-field">
            <label htmlFor="fb-name">Form name <span className="a-muted a-small">(only your team sees this)</span></label>
            <input id="fb-name" name="name" required maxLength={120} value={meta.name}
              onChange={(e) => setMeta((m) => ({ ...m, name: e.target.value, ...(!slugTouched && { slug: slugify(e.target.value) }) }))} />
          </div>
          <div className="a-field">
            <label htmlFor="fb-slug">Web address</label>
            <div className="fb-prefix"><span>/forms/</span>
              <input id="fb-slug" name="slug" maxLength={80} value={meta.slug} onChange={(e) => { setSlugTouched(true); setMeta((m) => ({ ...m, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })); }} />
            </div>
          </div>
        </div>
        <label className="a-switch">
          <input type="checkbox" name="is_active" defaultChecked={form.isActive} />
          <span className="a-switch__track" aria-hidden="true" />
          <span>Form is live <span className="a-muted a-small">(visitors can see and send it)</span></span>
        </label>
        <div className="fb-share">
          <div><span className="a-muted a-small">Own page</span><a href={`/forms/${savedSlug}`} target="_blank" rel="noopener"><code>/forms/{savedSlug}</code></a><CopyButton text={pageUrl} label="Copy link" /></div>
          <div><span className="a-muted a-small">Inside a blog post</span><code>[[form:{savedSlug}]]</code><CopyButton text={`[[form:${savedSlug}]]`} label="Copy code" /></div>
        </div>
      </section>

      <Tabs tabs={TABS}>
        {/* Questions */}
        <div className="fb-layout">
          <div className="fb-main">
            <section className="a-card">
              <div className="a-field">
                <label htmlFor="fb-title">Heading shown above the form <span className="a-muted a-small">(optional)</span></label>
                <input id="fb-title" name="title" maxLength={160} value={meta.title} onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))} placeholder="e.g. Request a free quote" />
              </div>
              <div className="a-field">
                <label htmlFor="fb-desc">Short introduction <span className="a-muted a-small">(optional)</span></label>
                <textarea id="fb-desc" name="description" rows={2} maxLength={600} value={meta.description} onChange={(e) => setMeta((m) => ({ ...m, description: e.target.value }))} />
              </div>
            </section>

            <section className="a-card">
              <div className="a-card__head">
                <h2>Fields <span className="a-muted a-small">({fields.filter(isInput).length} question{fields.filter(isInput).length === 1 ? "" : "s"})</span></h2>
                {fields.length > 1 && (
                  <button type="button" className="a-link" onClick={() => setOpen(open.size ? new Set() : new Set(fields.map((_, i) => i)))}>{open.size ? "Collapse all" : "Expand all"}</button>
                )}
              </div>
              {fields.length === 0 ? (
                <p className="a-empty-state">No fields yet. Add one below.</p>
              ) : (
                <ol className="fb-list">
                  {fields.map((f, i) => (
                    <FieldCard key={i} f={f} index={i} count={fields.length} open={open.has(i)}
                      labelRef={(el) => (labelRefs.current[i] = el)}
                      onToggle={() => setOpen((sset) => { const n = new Set(sset); n.has(i) ? n.delete(i) : n.add(i); return n; })}
                      onChange={(nf) => update(i, nf)} onMove={(d) => move(i, d)} onCopy={() => copy(i)} onRemove={() => remove(i)} />
                  ))}
                </ol>
              )}
              <div className="fb-add">
                <h3>Add a field</h3>
                <div className="fb-palette">
                  {Object.entries(FIELD_TYPES).map(([type, t]) => (
                    <button key={type} type="button" className="fb-palette__btn" onClick={() => add(type)} disabled={fields.length >= LIMITS.fields} title={t.hint}>
                      <AIcon name={t.icon} size={16} /><span>{t.label}</span>
                    </button>
                  ))}
                </div>
                {fields.length >= LIMITS.fields && <p className="a-hint">A form can have up to {LIMITS.fields} fields.</p>}
              </div>
            </section>
          </div>

          <aside className="fb-preview" aria-label="Live preview">
            <div className="fb-preview__bar"><AIcon name="eye" size={16} /> Live preview <span className="a-muted a-small">– try it: validation works here too</span></div>
            <div className="fb-preview__frame">
              <DynamicForm form={preview} preview />
            </div>
          </aside>
        </div>

        {/* After sending & emails */}
        <div className="fb-settings">
          <section className="a-card">
            <h2 className="a-card__title">When someone sends the form</h2>
            <div className="a-form__row">
              <div className="a-field">
                <label htmlFor="submit_label">Button text</label>
                <input id="submit_label" name="submit_label" maxLength={40} value={meta.submit_label} onChange={(e) => setMeta((m) => ({ ...m, submit_label: e.target.value }))} />
              </div>
              <div className="a-field">
                <label htmlFor="max_per_hour">Max sends per visitor per hour</label>
                <input id="max_per_hour" name="max_per_hour" type="number" min="1" max="100" defaultValue={s.max_per_hour} />
                <small className="a-hint">Stops spam floods. A hidden spam trap is always on.</small>
              </div>
            </div>
            <div className="a-field">
              <label htmlFor="success_message">Thank-you message</label>
              <textarea id="success_message" name="success_message" rows={2} maxLength={500} defaultValue={s.success_message} />
            </div>
            <div className="a-field">
              <label htmlFor="redirect_url">Or go to a page after sending <span className="a-muted a-small">(optional)</span></label>
              <input id="redirect_url" name="redirect_url" maxLength={300} defaultValue={s.redirect_url} placeholder="/thank-you  or  https://…" />
              <small className="a-hint">Leave empty to show the thank-you message under the form.</small>
            </div>
          </section>

          <section className="a-card">
            <h2 className="a-card__title">Email to your team</h2>
            <label className="a-switch">
              <input type="checkbox" name="notify" defaultChecked={s.notify === "1"} />
              <span className="a-switch__track" aria-hidden="true" />
              <span>Email every submission to the team</span>
            </label>
            <div className="a-form__row">
              <div className="a-field">
                <label htmlFor="notify_to">Send to <span className="a-muted a-small">(optional)</span></label>
                <input id="notify_to" name="notify_to" maxLength={500} defaultValue={s.notify_to} placeholder="hr@yourdomain.com" />
                <small className="a-hint">Up to 5, separated by commas. Empty = the team addresses in Site settings → Email.</small>
              </div>
              <div className="a-field">
                <label htmlFor="notify_subject">Subject</label>
                <input id="notify_subject" name="notify_subject" maxLength={200} defaultValue={s.notify_subject} />
                <small className="a-hint">You can use: {placeholders.map((p) => <code key={p} className="fb-ph">{`{${p}}`}</code>)}</small>
              </div>
            </div>
          </section>

          <section className="a-card">
            <h2 className="a-card__title">Thank-you email to the sender</h2>
            <label className="a-switch">
              <input type="checkbox" name="autoreply" defaultChecked={s.autoreply === "1"} />
              <span className="a-switch__track" aria-hidden="true" />
              <span>Send the sender a confirmation email <span className="a-muted a-small">(needs an Email field)</span></span>
            </label>
            <div className="a-field">
              <label htmlFor="autoreply_subject">Subject</label>
              <input id="autoreply_subject" name="autoreply_subject" maxLength={200} defaultValue={s.autoreply_subject} />
            </div>
            <div className="a-field">
              <label htmlFor="autoreply_message">Message</label>
              <textarea id="autoreply_message" name="autoreply_message" rows={7} maxLength={3000} defaultValue={s.autoreply_message} />
            </div>
            <p className="a-hint">You can use: {["form", "site", "name", "first_name", "email"].map((p) => <code key={p} className="fb-ph">{`{${p}}`}</code>)}. Answers to other questions aren't added to this email, so the form can't be used to send other people's words to any address.</p>
            <p className="a-hint">Emails use the server set up in <a href="/adminportal/settings#email">Site settings → Email</a>. Every email sent or failed shows in <a href="/adminportal/logs?source=email">Error logs</a>.</p>
          </section>
        </div>
      </Tabs>
    </ActionForm>
  );
}
