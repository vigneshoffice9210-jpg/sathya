"use client";
import { useRef, useState } from "react";
import ImageField from "./ImageField";
import { buildPalette, colorsFromPixels, DEFAULT_BRAND, DEFAULT_DARK, normalizeHex } from "@backend/lib/theme";

/** Draws the image small and returns its pixels. Throws for an image on another site that doesn't allow it. */
function readPixels(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const scale = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        resolve(ctx.getImageData(0, 0, w, h).data);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("load"));
    img.src = src;
  });
}

/** A colour picker with a code box next to it; both stay in step. */
function ColorInput({ id, label, value, onChange, disabled, hint }) {
  const [text, setText] = useState(value);
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setText(value); } // changed from outside (picked from the logo)
  return (
    <div className="a-field">
      <label htmlFor={id}>{label}</label>
      <div className="a-color">
        <input type="color" aria-label={`${label} picker`} value={normalizeHex(value) || "#000000"} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
        <input id={id} value={text} maxLength={7} disabled={disabled} spellCheck={false} placeholder="#0a6fc2"
          onChange={(e) => { setText(e.target.value); const hex = normalizeHex(e.target.value); if (hex) onChange(hex); }} />
      </div>
      {hint && <small className="a-hint">{hint}</small>}
    </div>
  );
}

/**
 * Site settings → General: logo, browser-tab icon and brand colours.
 * Uploading a logo picks the colours from it (can be switched off, and changed by hand afterwards);
 * the preview shows the whole palette that the website will use.
 */
export default function BrandFields({ s }) {
  const [brand, setBrand] = useState(normalizeHex(s.theme_brand) || DEFAULT_BRAND);
  const [dark, setDark] = useState(normalizeHex(s.theme_dark) || "");
  const [autoDark, setAutoDark] = useState(!normalizeHex(s.theme_dark));
  const [fromLogo, setFromLogo] = useState(true);
  const [note, setNote] = useState(null);
  const newLogo = useRef("");

  const pick = async (src) => {
    if (!src) return setNote({ err: true, text: "Add a logo first." });
    try {
      const { brand: b, dark: d } = colorsFromPixels(await readPixels(src));
      if (!b) return setNote({ err: true, text: "This logo has no clear colour (black, white or grey), so the colours were kept. Choose them below." });
      setBrand(b);
      if (d) { setDark(d); setAutoDark(false); } else setAutoDark(true);
      setNote({ text: `Colours picked from the logo: ${b}${d ? ` and ${d}` : ""}. Save to apply them to the website.` });
    } catch {
      setNote({ err: true, text: "Couldn't read this logo's colours (images from other websites can't be read). Upload the logo file instead, or choose the colours below." });
    }
  };

  const onLogo = (src, isFile) => {
    if (!isFile) return;
    newLogo.current = src;
    if (fromLogo) pick(src);
  };
  const pickFromCurrent = () => {
    const typed = document.querySelector('input[name="logo_url"]')?.value;
    pick(newLogo.current || typed || s.logo_url);
  };
  const reset = () => { setBrand(DEFAULT_BRAND); setDark(DEFAULT_DARK); setAutoDark(false); setNote(null); };

  const palette = buildPalette(brand, autoDark ? "" : dark);
  const adjusted = palette["--blue"] !== normalizeHex(brand);

  return (
    <>
      <div className="a-form__row">
        <ImageField name="logo_url" fileName="logo_file" label="Logo" value={s.logo_url} previewClass="a-imgfield__preview--logo" onPreview={onLogo}
          hint="A PNG with a transparent background works best (about 360 × 100 px, up to 2 MB)." />
        <div>
          <div className="a-field">
            <label htmlFor="logo_alt">Logo description (alt text)</label>
            <input id="logo_alt" name="logo_alt" defaultValue={s.logo_alt || ""} maxLength={120} />
            <small className="a-hint">Read out by screen readers and used by Google, e.g. your company name.</small>
          </div>
          <label className="a-check">
            <input type="checkbox" name="logo_reset" /> Go back to the original logo
          </label>
          <ImageField name="favicon_url" fileName="favicon_file" label="Browser tab icon (favicon)" value={s.favicon_url} previewClass="a-imgfield__preview--icon"
            hint="A square image, at least 64 × 64 px. Shown in browser tabs and bookmarks." />
        </div>
      </div>

      <fieldset className="a-fieldset">
        <legend>Brand colours</legend>
        <p className="a-hint">Buttons, links, the dark hero and footer, highlights and the admin panel all use these two colours.</p>
        <div className="a-brand__actions">
          <label className="a-check">
            <input type="checkbox" checked={fromLogo} onChange={(e) => setFromLogo(e.target.checked)} /> Pick the colours from the logo when I upload one
          </label>
          <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={pickFromCurrent}>Pick colours from the logo now</button>
          <button type="button" className="a-link" onClick={reset}>Use the original colours</button>
        </div>
        {note && <p className={`a-alert ${note.err ? "a-alert--warn" : "a-alert--info"}`} role="status">{note.text}</p>}

        <div className="a-form__row">
          <ColorInput id="theme_brand" label="Brand colour" value={brand} onChange={setBrand}
            hint={adjusted ? `Darkened to ${palette["--blue"]} on the website so white text on buttons stays readable.` : "The main colour of your logo."} />
          <div>
            <ColorInput id="theme_dark_pick" label="Dark colour" value={autoDark ? palette["--navy"] : dark || palette["--navy"]} onChange={(v) => { setDark(v); setAutoDark(false); }} disabled={autoDark}
              hint="Hero, footer and headings. Kept dark so white text stays readable." />
            <label className="a-check">
              <input type="checkbox" checked={autoDark} onChange={(e) => { setAutoDark(e.target.checked); if (!e.target.checked && !dark) setDark(palette["--navy"]); }} /> Work it out from the brand colour
            </label>
          </div>
        </div>
        {/* What is saved */}
        <input type="hidden" name="theme_brand" value={brand} />
        <input type="hidden" name="theme_dark" value={autoDark ? "" : dark} />

        <div className="a-brand__preview" style={palette} aria-label="Preview of the brand colours">
          <div className="a-brand__hero">
            <span className="a-brand__eyebrow">Preview</span>
            <strong>{s.site_name}</strong>
            <span className="a-brand__btn">Get a free quote</span>
          </div>
          <div className="a-brand__light">
            <span className="a-brand__chip">Highlight</span>
            <a href="#" onClick={(e) => e.preventDefault()}>A link in your colour</a>
            <span className="a-brand__bar" />
          </div>
          <ul className="a-brand__swatches">
            {["--blue", "--blue-700", "--accent", "--soft", "--blue-50", "--navy", "--deep"].map((k) => (
              <li key={k} style={{ background: `var(${k})` }} title={`${k}: ${palette[k]}`} />
            ))}
          </ul>
        </div>
      </fieldset>
    </>
  );
}
