/** Helpers that turn create/join failures into specific, low-cardinality analytics params. */

const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;

/**
 * Clean up what a person typed or pasted as a room code.
 * Accepts lowercase and stray spaces/dashes ("abc-123" -> "ABC123").
 */
export function normalizeRoomCode(input) {
  return String(input ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Why a typed code can't be a real room, or null when it is well-formed. */
export function roomCodeProblem(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return "empty";
  const clean = normalizeRoomCode(raw);
  if (ROOM_CODE_RE.test(clean)) return null;
  if (clean.length < 6) return "too_short";
  if (clean.length > 6) return "too_long";
  return "bad_chars";
}

/** Params describing the code a person typed, without sending the code itself. */
export function codeShape(input) {
  const raw = String(input ?? "").trim();
  return {
    code_length: raw.length,
    code_had_separators: /[^A-Za-z0-9]/.test(raw),
  };
}

/** Map an HTTP status from /api/create-room to a reason. */
export function createFailureReason(status) {
  if (status === 403) return "bot";
  if (status === 400) return "invalid";
  if (status === 405) return "bad_method";
  if (status === 503) return "no_code";
  if (status >= 500) return "server";
  if (status >= 400) return "client_error";
  return "bad_response";
}

/** Map a thrown error to a reason + a short code (Firebase `code` or error name). */
export function describeThrown(err) {
  const code = typeof err?.code === "string" ? err.code.replace(/^firestore\//, "") : undefined;
  const name = typeof err?.name === "string" ? err.name : undefined;
  let reason = "network";
  if (code === "permission-denied") reason = "permission_denied";
  else if (code === "unavailable" || code === "deadline-exceeded") reason = "network";
  else if (code) reason = "firestore_error";
  else if (name && name !== "TypeError") reason = "unexpected";
  return { reason, error_code: code || name };
}
