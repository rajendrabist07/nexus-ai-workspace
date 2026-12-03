#!/usr/bin/env node
/**
 * Verifies WCAG AA (>= 4.5:1 normal text) contrast ratios for all
 * light & dark theme color pairs defined in app/globals.css.
 */
import fs from "node:fs";
import path from "node:path";

const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

function parseVars(block) {
  const vars = {};
  for (const match of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/gi)) {
    vars[match[1]] = match[2].trim();
  }
  const resolve = (val, depth = 0) => {
    if (depth > 5) return val;
    const m = val.match(/^var\(--([a-z0-9-]+)\)$/i);
    if (m && vars[m[1]]) return resolve(vars[m[1]], depth + 1);
    return val;
  };
  for (const k of Object.keys(vars)) {
    vars[k] = resolve(vars[k]);
  }
  return vars;
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance([r, g, b]) {
  const a = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function contrast(hex1, hex2) {
  const l1 = luminance(hexToRgb(hex1));
  const l2 = luminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
const darkMatch = css.match(/\.dark\s*\{([\s\S]*?)\}/);

if (!rootMatch || !darkMatch) {
  console.error("Could not parse :root or .dark blocks");
  process.exit(1);
}

const themes = {
  light: parseVars(rootMatch[1]),
  dark: parseVars(darkMatch[1]),
};

const pairs = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "secondary"],
  ["primary-foreground", "primary"],
  ["brand-foreground", "brand"],
  ["brand", "background"],
  ["success-foreground", "success"],
  ["warn-foreground", "warn"],
  ["destructive-foreground", "destructive"],
  ["info-foreground", "info"],
];

let failed = false;
for (const [themeName, vars] of Object.entries(themes)) {
  console.log(`\n=== ${themeName.toUpperCase()} THEME CONTRAST ===`);
  for (const [fg, bg] of pairs) {
    const ratio = contrast(vars[fg], vars[bg]);
    const pass = ratio >= 4.5;
    if (!pass) failed = true;
    console.log(
      `${pass ? "PASS" : "FAIL"} | ${fg} (${vars[fg]}) on ${bg} (${vars[bg]}): ${ratio.toFixed(2)}:1`,
    );
  }
}

if (failed) {
  console.error("\nWCAG AA contrast check FAILED.");
  process.exit(1);
}
console.log("\nAll color pairs pass WCAG AA (>= 4.5:1).");
