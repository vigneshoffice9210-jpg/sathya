// Helpers for reading FormData in server actions.

export const str = (fd, key, max = 10000) => String(fd.get(key) ?? "").trim().slice(0, max);

export const int = (fd, key) => {
  const n = Number.parseInt(fd.get(key), 10);
  return Number.isFinite(n) ? n : null;
};

export const checked = (fd, key) => fd.get(key) === "on" || fd.get(key) === "1";

/** Empty, a site path (/media/…, /logo.png) or an https:// link. */
export const isImageUrl = (v) => !v || /^https?:\/\/[^\s]+$/i.test(v) || /^\/(?!\/)[^\s]*$/.test(v);

// The team works in India: <input type="datetime-local"> values are read and shown in IST,
// and stored in UTC like every other timestamp.
export function istInputToDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value || "")) return null;
  const d = new Date(`${value}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function dateToIstInput(d) {
  if (!d) return "";
  const t = new Date(new Date(d).getTime() + 330 * 60000);
  return t.toISOString().slice(0, 16);
}
