// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Guards the colors Lighthouse / axe flagged as low contrast. Reads the real CSS so a
// palette tweak that drops below WCAG AA (4.5:1 for text) fails here, not in an audit.
const css = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const globalCss = css("../styles/global.css");
const listDetailCss = css("../components/ListDetail.css");

function vars(source) {
  return Object.fromEntries([...source.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, k, v]) => [k, v]));
}
const V = { ...vars(globalCss), ...vars(listDetailCss) };

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const AA = 4.5;
const PALE_GREEN = "#dcfce7"; // eyebrow and active-language chips

describe("text colors meet WCAG AA", () => {
  it("green text on white, light grey and the pale green chip", () => {
    expect(contrast(V["green-d"], V.white)).toBeGreaterThanOrEqual(AA);
    expect(contrast(V["green-d"], V.light)).toBeGreaterThanOrEqual(AA);
    expect(contrast(V["green-d"], PALE_GREEN)).toBeGreaterThanOrEqual(AA);
  });

  it("white text on green buttons and the list header", () => {
    expect(contrast(V.white, V["green-d"])).toBeGreaterThanOrEqual(AA);
  });

  it("secondary grey text on white and on the page background", () => {
    expect(contrast(V.gray, V.white)).toBeGreaterThanOrEqual(AA);
    expect(contrast(V.gray, V.light)).toBeGreaterThanOrEqual(AA);
  });

  it("red text and white-on-red buttons", () => {
    expect(contrast(V.red, V.white)).toBeGreaterThanOrEqual(AA);
  });

  it.each(Object.entries(V).filter(([k]) => k.startsWith("cat-")))(
    "category label %s on white",
    (_name, hex) => {
      expect(contrast(hex, V.white)).toBeGreaterThanOrEqual(AA);
    },
  );

  it("found the colors it checks (so a rename can't silently skip them)", () => {
    for (const key of ["green-d", "gray", "red", "white", "light"]) expect(V[key]).toBeDefined();
    expect(Object.keys(V).filter((k) => k.startsWith("cat-")).length).toBeGreaterThanOrEqual(11);
  });
});
