import { describe, it, expect } from "vitest";
import {
  codeShape, createFailureReason, describeThrown, normalizeRoomCode, roomCodeProblem,
} from "../roomFailures.js";

describe("room code validation", () => {
  it("normalizes case and separators", () => {
    expect(normalizeRoomCode(" abc-123 ")).toBe("ABC123");
    expect(normalizeRoomCode(null)).toBe("");
  });
  it("accepts a well-formed code, even typed sloppily", () => {
    expect(roomCodeProblem("ABC123")).toBeNull();
    expect(roomCodeProblem("abc 123")).toBeNull();
  });
  it("explains why a code is bad", () => {
    expect(roomCodeProblem("")).toBe("empty");
    expect(roomCodeProblem("ABCD")).toBe("too_short");   // used to reach Firestore -> "network"
    expect(roomCodeProblem("ABC12345")).toBe("too_long");
  });
  it("describes code shape without leaking the code", () => {
    expect(codeShape("ab-12")).toEqual({ code_length: 5, code_had_separators: true });
  });
});

describe("failure reasons", () => {
  it("maps create statuses", () => {
    expect(createFailureReason(403)).toBe("bot");
    expect(createFailureReason(400)).toBe("invalid");
    expect(createFailureReason(503)).toBe("no_code");
    expect(createFailureReason(500)).toBe("server");
    expect(createFailureReason(405)).toBe("bad_method");
  });
  it("separates permission errors from real network errors", () => {
    expect(describeThrown({ code: "permission-denied" }).reason).toBe("permission_denied");
    expect(describeThrown({ code: "unavailable" }).reason).toBe("network");
    expect(describeThrown(new TypeError("Failed to fetch"))).toEqual({ reason: "network", error_code: "TypeError" });
  });
});
