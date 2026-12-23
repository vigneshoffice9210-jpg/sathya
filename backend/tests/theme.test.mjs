import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPalette, colorsFromPixels, contrast, DEFAULT_BRAND, DEFAULT_DARK, hexToRgb, normalizeHex, rgbToHsl, hslToRgb, rgbToHex, themeCss,
} from "../lib/theme.js";

test("normalizeHex accepts #rgb / rrggbb and rejects anything else", () => {
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex(" 0A6FC2 "), "#0a6fc2");
  for (const bad of ["", "red", "#12345", "#1234567", "url(x)", "#0a6fc2;}body{", null]) assert.equal(normalizeHex(bad), "");
});

test("hsl round trip", () => {
  for (const hex of ["#0a6fc2", "#e53935", "#ffffff", "#000000", "#2e7d32"]) {
    assert.equal(rgbToHex(hslToRgb(rgbToHsl(hexToRgb(hex)))), hex);
  }
});

test("default colours print no override (globals.css already has them)", () => {
  assert.equal(themeCss(DEFAULT_BRAND, DEFAULT_DARK), "");
  assert.equal(themeCss("", ""), "");
});

test("a custom colour prints every variable, with only safe characters", () => {
  const css = themeCss("#e53935", "");
  assert.match(css, /^:root\{.*\}$/);
  for (const v of ["--blue:", "--blue-700:", "--navy:", "--deep:", "--accent:", "--soft:", "--brand-rgb:", "--navy-rgb:", "--soft-rgb:"]) assert.ok(css.includes(v), v);
  assert.match(css.slice(6, -1), /^[-a-z0-9:#;, ]+$/);
  // Junk can't break out of the style element
  assert.equal(themeCss("</style><script>", "x"), "");
});

test("white text stays readable on the brand colour and the dark colour stays dark", () => {
  for (const brand of ["#ffeb3b", "#00e5ff", "#ffc107", "#e53935", "#0a6fc2", "#ffffff"]) {
    const p = buildPalette(brand, "#f0f0f0");
    assert.ok(contrast(p["--blue"], "#ffffff") >= 4.5, `${brand} → ${p["--blue"]}`);
    assert.ok(contrast(p["--navy"], "#ffffff") >= 7, `${brand} dark → ${p["--navy"]}`);
  }
});

test("colorsFromPixels finds the logo colour and ignores transparent, white and grey pixels", () => {
  const px = [];
  const put = (rgba, n) => { for (let i = 0; i < n; i++) px.push(...rgba); };
  put([0, 0, 0, 0], 500);       // transparent background
  put([255, 255, 255, 255], 400); // white
  put([90, 90, 90, 255], 300);   // grey text
  put([229, 57, 53, 255], 200);  // red mark
  put([20, 30, 90, 255], 60);    // dark navy text
  const { brand, dark } = colorsFromPixels(Uint8ClampedArray.from(px));
  assert.equal(brand, "#e53935");
  assert.equal(dark, "#141e5a");
  assert.deepEqual(colorsFromPixels(Uint8ClampedArray.from([255, 255, 255, 255, 0, 0, 0, 255])), { brand: "", dark: "" });
});

test("a small vivid mark beats larger dark text, and a one-colour logo still works", () => {
  const px = [];
  const put = (rgba, n) => { for (let i = 0; i < n; i++) px.push(...rgba); };
  put([20, 30, 90, 255], 8800); // big dark-navy word mark
  put([229, 57, 53, 255], 5000); // smaller red symbol
  assert.deepEqual(colorsFromPixels(Uint8ClampedArray.from(px)), { brand: "#e53935", dark: "#141e5a" });
  const navyOnly = [];
  for (let i = 0; i < 500; i++) navyOnly.push(20, 60, 140, 255);
  assert.equal(colorsFromPixels(Uint8ClampedArray.from(navyOnly)).brand, "#143c8c");
});
