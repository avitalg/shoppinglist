// Length limits and cleanup for user-entered names. Shared by the browser and
// /api/create-room so both enforce the same rules.

export const MAX_SPACE_NAME = 40;
export const MAX_LIST_NAME = 60;
export const MAX_ITEM_TEXT = 80;
export const MAX_NOTE = 200;
export const MAX_ASSIGNEE = 40;

// Control characters, zero-width characters and bidirectional overrides/isolates, which can
// hide text or reorder what people see. U+200E/U+200F (LRM/RLM) are kept: Hebrew text uses them.
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F​-‍‪-‮⁠-⁩﻿]/g;

const LINK_PATTERNS = [
  /\bhttps?:\/\//i,
  /\bwww\./i,
  /\b(?:t|wa)\.me\b/i,
  /\b[a-z0-9-]+\.(?:com|net|org|io|ai|co|me|app|xyz|info|biz|ly|gg|tv|cc|link|top|site|online|shop|store|live|club|vip|dev|page)\b/i,
];

const codePoints = (s) => Array.from(s).length;

/** Remove invisible/control characters, collapse whitespace, trim. Does not cut the length. */
export function cleanText(raw) {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Clean and cut to `max` characters (for fields where silently trimming is fine). */
export function clampText(raw, max) {
  return Array.from(cleanText(raw)).slice(0, max).join("");
}

export function hasLink(text) {
  return LINK_PATTERNS.some((re) => re.test(text));
}

/**
 * Validate a name that is shown to everyone in a space (space or list name).
 * Links are refused: names are the field spammers use to advertise.
 * @returns {{ ok: true, name: string } | { ok: false, reason: "empty" | "too_long" | "link" }}
 */
export function validateName(raw, max) {
  if (typeof raw !== "string") return { ok: false, reason: "empty" };
  const name = cleanText(raw);
  if (!name) return { ok: false, reason: "empty" };
  if (codePoints(name) > max) return { ok: false, reason: "too_long" };
  if (hasLink(name)) return { ok: false, reason: "link" };
  return { ok: true, name };
}

export const validateSpaceName = (raw) => validateName(raw, MAX_SPACE_NAME);
export const validateListName = (raw) => validateName(raw, MAX_LIST_NAME);
