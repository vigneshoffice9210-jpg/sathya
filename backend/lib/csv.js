// CSV downloads for spreadsheets. Visitors type the data, so cells starting with = + - @ (or a tab /
// carriage return before one) would run as formulas in Excel or Sheets: those get a leading apostrophe.

export function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Rows (arrays) → CSV text with a BOM so Excel reads UTF-8 correctly. */
export const toCsv = (rows) => "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
