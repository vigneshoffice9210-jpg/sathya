// Display pieces for Site Kit: stat tiles, a daily line chart and bar lists. Server components (no JS needed).

const nf = new Intl.NumberFormat("en-IN");
export const fmtNum = (v) => nf.format(Math.round(v || 0));
export const fmtPct = (v) => `${((v || 0) * 100).toFixed(1)}%`;
export const fmtPos = (v) => (v ? v.toFixed(1) : "–");
export const fmtDuration = (sec) => {
  const s = Math.round(sec || 0);
  return s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
};

/** A headline number with the change against the previous period. lowerIsBetter for search position. */
export function Stat({ label, value, now, before, lowerIsBetter = false, hint }) {
  let change = null;
  if (before > 0 && now != null) {
    const pct = ((now - before) / before) * 100;
    const good = lowerIsBetter ? pct < 0 : pct > 0;
    if (Math.abs(pct) >= 0.5) change = { text: `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}%`, good };
  }
  return (
    <div className="sk-stat">
      <span className="sk-stat__label">{label}</span>
      <strong className="sk-stat__value">{value}</strong>
      {change ? (
        <span className={`sk-stat__change ${change.good ? "is-up" : "is-down"}`} title="Compared with the previous period">{change.text}</span>
      ) : (
        <span className="sk-stat__change">{hint || "\u00a0"}</span>
      )}
    </div>
  );
}

const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** Daily line chart. series: [{ key, label, color }], data: [{ date, [key]: number }].
 *  Each line is scaled to its own peak so a small series (clicks) stays readable next to a big one (impressions). */
export function LineChart({ data, series, label }) {
  if (!data?.length) return <p className="a-muted a-small">No daily data for this period yet.</p>;
  const W = 640, H = 170, P = { l: 8, r: 8, t: 12, b: 24 };
  const peaks = Object.fromEntries(series.map((s) => [s.key, Math.max(1, ...data.map((d) => d[s.key] || 0))]));
  const x = (i) => P.l + (data.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (data.length - 1));
  const y = (v, key) => P.t + (H - P.t - P.b) * (1 - (v || 0) / (peaks[key] * 1.08));
  const totals = series.map((s) => `${s.label}: ${fmtNum(data.reduce((a, d) => a + (d[s.key] || 0), 0))}`).join(", ");
  return (
    <figure className="sk-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}, ${shortDate(data[0].date)} to ${shortDate(data.at(-1).date)}. ${totals}`} preserveAspectRatio="none">
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1={P.l} x2={W - P.r} y1={P.t + (H - P.t - P.b) * f} y2={P.t + (H - P.t - P.b) * f} className="sk-chart__grid" />)}
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} className="sk-chart__axis" />
        {series.map((s, si) => {
          const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d[s.key], s.key).toFixed(1)}`);
          return (
            <g key={s.key}>
              {si === 0 && <path d={`M${x(0)},${H - P.b} L${pts.join(" L")} L${x(data.length - 1)},${H - P.b} Z`} fill={s.color} opacity="0.1" />}
              <polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </g>
          );
        })}
        {/* hover targets with exact values */}
        {data.map((d, i) => (
          <rect key={d.date} x={x(i) - (W / data.length) / 2} y={P.t} width={W / data.length} height={H - P.t - P.b} fill="transparent">
            <title>{`${shortDate(d.date)}: ${series.map((s) => `${s.label} ${fmtNum(d[s.key])}`).join(", ")}`}</title>
          </rect>
        ))}
        <text x={P.l} y={H - 6} className="sk-chart__label">{shortDate(data[0].date)}</text>
        <text x={W - P.r} y={H - 6} textAnchor="end" className="sk-chart__label">{shortDate(data.at(-1).date)}</text>
      </svg>
      <figcaption className="sk-legend">
        {series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label} <span className="a-muted">(peak {fmtNum(peaks[s.key])}/day)</span></span>)}
        {series.length > 1 && <span className="a-muted">Each line has its own scale · hover for exact numbers</span>}
      </figcaption>
    </figure>
  );
}

/** Horizontal bars with share of total. items: [{ name, value }] */
export function BarList({ items, valueLabel }) {
  if (!items?.length) return <p className="a-muted a-small">No data yet.</p>;
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  return (
    <ul className="sk-bars">
      {items.map((i) => (
        <li key={i.name}>
          <div className="sk-bars__row"><span>{i.name || "(not set)"}</span><span>{fmtNum(i.value)} <span className="a-muted">· {Math.round((i.value / total) * 100)}%</span></span></div>
          <div className="sk-bars__track" aria-hidden="true"><span style={{ width: `${(i.value / total) * 100}%` }} /></div>
        </li>
      ))}
      <li className="sr-only">{valueLabel}</li>
    </ul>
  );
}

/** PageSpeed score ring. */
export function ScoreRing({ score, label }) {
  const cls = score == null ? "na" : score >= 90 ? "good" : score >= 50 ? "ok" : "poor";
  const r = 26, c = 2 * Math.PI * r;
  return (
    <div className={`sk-ring sk-ring--${cls}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="sk-ring__bg" />
        <circle cx="32" cy="32" r={r} className="sk-ring__fg" strokeDasharray={c} strokeDashoffset={c * (1 - (score || 0) / 100)} />
      </svg>
      <strong>{score ?? "–"}</strong>
      <span>{label}</span>
    </div>
  );
}
