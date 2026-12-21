// Line icons for the admin panel (24×24, stroke-based).
const ICONS = {
  dashboard: { d: "M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" },
  inbox: { d: "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" },
  layers: { d: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" },
  pen: { d: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" },
  file: { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" },
  mail: { d: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6" },
  chat: { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" },
  users: { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75", circles: [[9, 7, 4]] },
  history: { d: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l4 2" },
  sliders: { d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" },
  user: { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2", circles: [[12, 7, 4]] },
  external: { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" },
  logout: { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" },
  plus: { d: "M12 5v14M5 12h14" },
  search: { d: "m21 21-4.3-4.3", circles: [[11, 11, 8]] },
  eye: { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z", circles: [[12, 12, 3]] },
  trash: { d: "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" },
  image: { d: "m21 15-5-5L5 21", rects: [[3, 3, 18, 18, 2]], circles: [[8.5, 8.5, 1.5]] },
  check: { d: "M20 6 9 17l-5-5" },
  send: { d: "M22 2 11 13M22 2l-7 20-4-9-9-4z" },
  menu: { d: "M3 6h18M3 12h18M3 18h18" },
  up: { d: "M12 19V5M5 12l7-7 7 7" },
  down: { d: "M12 5v14M19 12l-7 7-7-7" },
  x: { d: "M18 6 6 18M6 6l12 12" },
  globe: { d: "M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z", circles: [[12, 12, 10]] },
  lock: { d: "M7 11V7a5 5 0 0 1 10 0v4", rects: [[3, 11, 18, 11, 2]] },
  copy: { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1", rects: [[9, 9, 13, 13, 2]] },
  hash: { d: "M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" },
  alert: { d: "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01" },
  code: { d: "m16 18 6-6-6-6M8 6l-6 6 6 6" },
  tag: { d: "M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" },
  bolt: { d: "M13 2 3 14h9l-1 8 10-12h-9z" },
  refresh: { d: "M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" },
  trend: { d: "M23 6 13.5 15.5l-5-5L1 18M17 6h6v6" },
  plug: { d: "M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z" },
  phone: { d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" },
  layout: { d: "M3 9h18M9 21V9", rects: [[3, 3, 18, 18, 2]] },
  chart: { d: "M18 20V10M12 20V4M6 20v-6" },
};

export default function AIcon({ name, size = 18, className = "a-ico" }) {
  const icon = ICONS[name] || ICONS.file;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {icon.rects?.map(([x, y, w, h, rx], i) => <rect key={`r${i}`} x={x} y={y} width={w} height={h} rx={rx} />)}
      {icon.circles?.map(([cx, cy, r], i) => <circle key={`c${i}`} cx={cx} cy={cy} r={r} />)}
      <path d={icon.d} />
    </svg>
  );
}
