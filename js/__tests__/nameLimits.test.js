// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  MAX_LIST_NAME, MAX_SPACE_NAME, clampText, cleanText, hasLink, validateListName, validateSpaceName,
} from "../nameLimits.js";

describe("cleanText", () => {
  it("drops control, zero-width and bidi-override characters and collapses whitespace", () => {
    expect(cleanText("  a\u0000b​c‮d \n\t e  ")).toBe("abcd e");
  });
  it("keeps Hebrew text and the LRM/RLM marks Hebrew relies on", () => {
    expect(cleanText("משפחת כהן")).toBe("משפחת כהן");
    expect(cleanText("א‏ב")).toBe("א‏ב");
  });
  it("handles non-strings", () => {
    expect(cleanText(undefined)).toBe("");
    expect(cleanText(null)).toBe("");
  });
});

describe("clampText", () => {
  it("cuts to the limit by characters, never splitting an emoji", () => {
    expect(clampText("😀😀😀😀", 2)).toBe("😀😀");
    expect(clampText("abcdef", 3)).toBe("abc");
  });
});

describe("hasLink", () => {
  it.each(["http://x.y", "https://muse.ai/join", "www.site", "a.com", "t.me/x", "wa.me/1", "x.AI"])(
    "detects %s", (text) => expect(hasLink(text)).toBe(true));
  it.each(["Mr.Smith", "Home 2.0", "e.g. milk", "Dr. Cohen", "משפחת כהן", "3.5% milk"])(
    "ignores %s", (text) => expect(hasLink(text)).toBe(false));
});

describe("validateName", () => {
  it("returns the cleaned name when it is fine", () => {
    expect(validateSpaceName("  The   Glazers ")).toEqual({ ok: true, name: "The Glazers" });
  });
  it("reports why a name is refused", () => {
    expect(validateSpaceName("")).toEqual({ ok: false, reason: "empty" });
    expect(validateSpaceName(42)).toEqual({ ok: false, reason: "empty" });
    expect(validateSpaceName("x".repeat(MAX_SPACE_NAME + 1))).toEqual({ ok: false, reason: "too_long" });
    expect(validateSpaceName("join https://x.io")).toEqual({ ok: false, reason: "link" });
  });
  it("uses a longer limit for list names", () => {
    expect(validateListName("x".repeat(MAX_LIST_NAME)).ok).toBe(true);
    expect(validateListName("x".repeat(MAX_LIST_NAME + 1)).ok).toBe(false);
    expect(MAX_LIST_NAME).toBeGreaterThan(MAX_SPACE_NAME);
  });
});
