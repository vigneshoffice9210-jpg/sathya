"use client";
import { Children, useEffect, useState } from "react";
import AIcon from "./AIcon";

/**
 * Tabbed panels. Hidden panels stay in the DOM, so one form can span every tab.
 * Usage: <Tabs tabs={[{ id, label, icon }]}><div>…</div><div>…</div></Tabs>
 * The open tab is kept in the URL hash (#tab-id) so a refresh stays on it.
 */
export default function Tabs({ tabs, children }) {
  const [active, setActive] = useState(tabs[0].id);
  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    if (tabs.some((t) => t.id === fromHash)) setActive(fromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const choose = (id) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };
  const panels = Children.toArray(children);
  return (
    <div className="a-tabset">
      <div className="a-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={active === t.id} aria-controls={`panel-${t.id}`}
            className={active === t.id ? "active" : ""} onClick={() => choose(t.id)}>
            {t.icon && <AIcon name={t.icon} size={16} />} {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={active !== t.id} className="a-tabpanel">
          {panels[i]}
        </div>
      ))}
    </div>
  );
}
