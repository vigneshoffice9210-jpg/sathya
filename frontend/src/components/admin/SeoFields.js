"use client";
import { useState } from "react";
import { useSiteName } from "./SiteName";

const TITLE_IDEAL = [30, 60];
const DESC_IDEAL = [120, 160];

function Counter({ value, ideal: [min, max], hard }) {
  const n = value.length;
  const tone = n === 0 ? "" : n < min ? "warn" : n <= max ? "ok" : "bad";
  const tip = n === 0 ? "Uses the default" : n < min ? "A bit short" : n <= max ? "Good length" : "May be cut off in Google";
  return (
    <span className={`a-counter a-counter--${tone}`}>
      {n}/{hard} · {tip}
    </span>
  );
}

/**
 * Meta title + description with live character counters and a Google search-result preview.
 * fallbackTitle / fallbackDescription: what's used when the fields are left empty.
 */
export default function SeoFields({ title = "", description = "", fallbackTitle = "", fallbackDescription = "", path = "/", siteName: siteNameProp, legend = "Search engine (SEO)" }) {
  const contextName = useSiteName();
  const siteName = siteNameProp || contextName;
  const [t, setT] = useState(title || "");
  const [d, setD] = useState(description || "");
  const shownTitle = t || fallbackTitle;
  const fullTitle = shownTitle && !shownTitle.includes(siteName) ? `${shownTitle} | ${siteName}` : shownTitle;
  const shownDesc = d || fallbackDescription;

  return (
    <fieldset className="a-fieldset">
      <legend>{legend}</legend>
      <div className="a-serp" aria-label="Google search result preview">
        <span className="a-serp__url">yourdomain.com{path === "/" ? "" : ` › ${path.replace(/^\//, "").split("/").join(" › ")}`}</span>
        <span className="a-serp__title">{fullTitle || "Page title"}</span>
        <span className="a-serp__desc">{shownDesc ? (shownDesc.length > 160 ? shownDesc.slice(0, 157) + "…" : shownDesc) : "Page description shown in search results."}</span>
      </div>
      <div className="a-field">
        <div className="a-field__top">
          <label htmlFor="meta_title">Meta title</label>
          <Counter value={t} ideal={TITLE_IDEAL} hard={160} />
        </div>
        <input id="meta_title" name="meta_title" maxLength={160} value={t} onChange={(e) => setT(e.target.value)} placeholder={fallbackTitle ? `Default: ${fallbackTitle}` : ""} />
      </div>
      <div className="a-field">
        <div className="a-field__top">
          <label htmlFor="meta_description">Meta description</label>
          <Counter value={d} ideal={DESC_IDEAL} hard={300} />
        </div>
        <textarea id="meta_description" name="meta_description" rows={3} maxLength={300} value={d} onChange={(e) => setD(e.target.value)} placeholder={fallbackDescription ? `Default: ${fallbackDescription}` : ""} />
      </div>
    </fieldset>
  );
}
