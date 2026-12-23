import Link from "next/link";

/**
 * "Show in the main menu" box on page and service screens.
 * Nothing is added to the menu automatically – tick the box to add the link (or show it again);
 * untick to hide it (its place and label are kept in Admin → Menus).
 * state: null (not in the main menu) or { show, label }.
 */
export default function MenuBox({ state, defaultLabel = "", isNew = false }) {
  const status = !state ? "Not in the main menu" : state.show ? "Shown in the main menu" : "In the main menu, but hidden";
  return (
    <div className="a-card a-menubox">
      <h3>Menu</h3>
      <input type="hidden" name="menu_box" value="1" />
      <label className="a-switch">
        <input type="checkbox" name="in_menu" defaultChecked={!!state?.show} />
        <span className="a-switch__track" aria-hidden="true" />
        <span>Show in the main menu</span>
      </label>
      <div className="a-field">
        <label htmlFor="menu_label">Menu label <span className="a-muted">(optional)</span></label>
        <input id="menu_label" name="menu_label" maxLength={40} defaultValue={state?.label || ""} placeholder={defaultLabel ? defaultLabel.slice(0, 40) : "Uses the page title"} />
        <small className="a-hint">Short text for the menu, e.g. “Pricing”.</small>
      </div>
      {!isNew && <p className="a-small a-menubox__status"><span className={`a-dot ${state?.show ? "a-dot--on" : ""}`} aria-hidden="true" /> {status}</p>}
      <p className="a-hint">Order, footer links and other menus: <Link href="/adminportal/menus">Menus</Link>.</p>
    </div>
  );
}
