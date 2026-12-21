// Small labelled form fields used by the settings-style admin pages.
export const Field = ({ name, label, s = {}, hint, type = "text", children, ...rest }) => (
  <div className="a-field">
    <label htmlFor={name}>{label}</label>
    <input id={name} name={name} type={type} defaultValue={s[name] || ""} {...rest} />
    {hint && <small className="a-hint">{hint}</small>}
    {children}
  </div>
);

export const Area = ({ name, label, s = {}, hint, rows = 3, ...rest }) => (
  <div className="a-field">
    <label htmlFor={name}>{label}</label>
    <textarea id={name} name={name} rows={rows} defaultValue={s[name] || ""} {...rest} />
    {hint && <small className="a-hint">{hint}</small>}
  </div>
);

export const Switch = ({ name, label, s = {}, hint }) => (
  <div>
    <label className="a-switch">
      <input type="checkbox" name={name} defaultChecked={s[name] === "1"} />
      <span className="a-switch__track" aria-hidden="true" />
      <span>{label}</span>
    </label>
    {hint && <small className="a-hint a-switch__hint">{hint}</small>}
  </div>
);

/** Green / grey status pill. */
export const Status = ({ on, children }) => <span className={`a-pill ${on ? "a-pill--on" : "a-pill--off"}`}>{children}</span>;
