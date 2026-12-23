// Brand theme: turns one or two colours (usually picked from the logo) into every colour the
// website uses. Pure functions with no Node imports, so the admin page can use them in the browser too.
//
// The CSS defaults in frontend/src/app/globals.css are the original theme; themeCss() prints a :root
// block that overrides them, and prints nothing when the colours are the defaults.

export const DEFAULT_BRAND = "#0a6fc2";
export const DEFAULT_DARK = "#05213f";

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** "#abc", "abc", "#AABBCC" → "#aabbcc"; anything else → "" */
export function normalizeHex(value) {
  let s = String(value ?? "").trim().toLowerCase();
  if (s.startsWith("#")) s = s.slice(1);
  if (/^[0-9a-f]{3}$/.test(s)) s = s.replace(/./g, (c) => c + c);
  return /^[0-9a-f]{6}$/.test(s) ? `#${s}` : "";
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex).slice(1);
  return h ? [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) : null;
}

export function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

/** [r,g,b] 0–255 → [h 0–360, s 0–100, l 0–100] */
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}

export function hslToRgb([h, s, l]) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const hsl = (h, s, l) => rgbToHex(hslToRgb([h, s, l]));
/** Mix two colours; amount 0 = a, 1 = b */
const mix = (a, b, amount) => {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * amount));
};

/** WCAG relative luminance and contrast ratio */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Darken (keeping the hue) until white text on it is readable: buttons use white text on the brand colour. */
export function readableOnWhiteText(hex, min = 4.5) {
  let c = normalizeHex(hex);
  if (!c) return "";
  const [h, s, l0] = rgbToHsl(hexToRgb(c));
  for (let l = l0; contrast(c, "#ffffff") < min && l > 5; l -= 1) c = hsl(h, s, l);
  return c;
}

/** A deep background colour in the brand's hue (used when no dark colour is chosen). */
export function darkFromBrand(brand) {
  const [h, s] = rgbToHsl(hexToRgb(brand));
  return hsl(h, Math.min(s, 85) * 0.85, 13);
}

/**
 * Every theme variable for a brand colour and an optional dark colour.
 * The brand is darkened if white text on it would be hard to read; the dark colour is kept dark.
 */
export function buildPalette(brandInput, darkInput) {
  const brand = readableOnWhiteText(normalizeHex(brandInput) || DEFAULT_BRAND);
  let dark = normalizeHex(darkInput) || darkFromBrand(brand);
  const [dh, ds, dl] = rgbToHsl(hexToRgb(dark));
  if (dl > 20) dark = hsl(dh, ds, 18); // headings and dark sections need a dark colour

  const [h, s, l] = rgbToHsl(hexToRgb(brand));
  const ts = Math.min(s, 90); // tints of very saturated colours look neon
  const [nh, ns, nl] = rgbToHsl(hexToRgb(dark));
  const rgb = (hex) => hexToRgb(hex).join(", ");

  const p = {
    "--blue": brand,
    "--blue-600": mix(brand, "#000000", 0.14),
    "--blue-700": mix(brand, "#000000", 0.3),
    "--blue-50": hsl(h, ts * 0.85, 95),
    "--blue-100": hsl(h, ts * 0.8, 90),
    "--navy": dark,
    "--navy-2": hsl(nh, ns, nl + 5),
    "--navy-3": hsl(nh, ns, nl + 8),
    "--navy-4": mix(dark, brand, 0.55),
    "--deep": hsl(nh, ns, nl * 0.62),
    "--accent": hsl(h, ts, clamp(l + 15, 45, 62)),
    "--accent-2": hsl(h, ts, clamp(l + 7, 38, 55)),
    "--soft": hsl(h, Math.min(ts, 85), 80),
    "--pale": hsl(h, Math.min(ts, 85), 90),
    "--glow": hsl(h, Math.min(ts + 10, 100), 78),
    "--bg-soft": hsl(h, ts * 0.6, 97.5),
  };
  for (const k of ["--blue", "--navy", "--deep", "--accent", "--soft", "--pale"]) {
    const name = { "--blue": "--brand-rgb" }[k] || `${k}-rgb`;
    p[name] = rgb(p[k]);
  }
  return p;
}

/** The :root override for the saved colours; "" for the default theme (globals.css already has it). */
export function themeCss(brandInput, darkInput) {
  const brand = normalizeHex(brandInput), dark = normalizeHex(darkInput);
  if ((!brand || brand === DEFAULT_BRAND) && (!dark || dark === DEFAULT_DARK)) return "";
  const p = buildPalette(brand, dark);
  return `:root{${Object.entries(p).map(([k, v]) => `${k}:${v}`).join(";")}}`;
}

/**
 * The logo's main colours, from its pixels ([r,g,b,a, r,g,b,a, …], e.g. canvas ImageData.data).
 * brand: the logo's most prominent vivid colour; dark: a dark coloured shade if the logo has one.
 * Returns { brand: "" } for a black/white/grey logo, so the caller keeps the current colours.
 */
export function colorsFromPixels(data) {
  const buckets = new Map();
  const darks = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue; // transparent background
    const px = [data[i], data[i + 1], data[i + 2]];
    const [, s, l] = rgbToHsl(px);
    const key = px.map((v) => v >> 4).join(",");
    if (l < 30 && l > 4 && s > 25) add(darks, key, px, 1);
    if (s < 28 || l > 90 || l < 12) continue; // white, black, grey
    // Vivid colours win over large dull areas (a logo's dark text usually covers more pixels than its mark)
    const chroma = (Math.max(...px) - Math.min(...px)) / 255;
    add(buckets, key, px, chroma * chroma);
  }
  const top = (m) => [...m.values()].sort((a, b) => b.w - a.w)[0];
  const avg = (b) => rgbToHex(b.sum.map((v) => v / b.n));
  const best = top(buckets);
  const dark = top(darks);
  return { brand: best ? avg(best) : "", dark: dark && dark.n > 30 ? avg(dark) : "" };

  function add(map, key, px, weight) {
    const b = map.get(key) || { n: 0, w: 0, sum: [0, 0, 0] };
    b.n += 1; b.w += weight;
    px.forEach((v, j) => (b.sum[j] += v));
    map.set(key, b);
  }
}
