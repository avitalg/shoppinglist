// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkBotId = vi.fn();
vi.mock("botid/server", () => ({ checkBotId }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));

const created = [];
let createImpl;
const getFirestore = vi.fn();
const generateRoomCode = vi.fn();
vi.mock("../api/_firebaseAdmin.js", () => ({ getFirestore, generateRoomCode }));

const { default: handler } = await import("../api/create-room.js");

function makeRes() {
  return {
    statusCode: null,
    body: null,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

const post = (body) => ({ method: "POST", headers: {}, body });

beforeEach(() => {
  vi.clearAllMocks();
  created.length = 0;
  checkBotId.mockResolvedValue({ isBot: false });
  let n = 0;
  generateRoomCode.mockImplementation(() => `CODE${String(++n).padStart(2, "0")}`);
  createImpl = async () => {};
  getFirestore.mockReturnValue({
    collection: () => ({
      doc: (code) => ({
        create: async (data) => {
          await createImpl(code, data);
          created.push({ code, data });
        },
      }),
    }),
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe("POST /api/create-room", () => {
  it("creates a space and returns its code and trimmed name", async () => {
    const res = makeRes();
    await handler(post({ name: "  The Glazers  " }), res);

    expect(res.statusCode).toBe(201);
    expect(res.body).toEqual({ roomId: "CODE01", name: "The Glazers" });
    expect(created).toHaveLength(1);
    expect(created[0].data).toMatchObject({ name: "The Glazers", code: "CODE01", createdAt: "SERVER_TS" });
  });

  it("rejects anything but POST", async () => {
    const res = makeRes();
    await handler({ method: "GET", headers: {} }, res);
    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("POST");
    expect(getFirestore).not.toHaveBeenCalled();
  });

  it("blocks bots before touching the database", async () => {
    checkBotId.mockResolvedValue({ isBot: true });
    const res = makeRes();
    await handler(post({ name: "Home" }), res);
    expect(res.statusCode).toBe(403);
    expect(getFirestore).not.toHaveBeenCalled();
  });

  it.each([
    ["missing body", undefined],
    ["empty name", { name: "" }],
    ["blank name", { name: "   " }],
    ["non-string name", { name: 42 }],
    ["name over 40 characters", { name: "x".repeat(41) }],
    ["only invisible characters", { name: "\u200B\u202E\u0000 \uFEFF" }],
  ])("returns 400 for %s", async (_label, body) => {
    const res = makeRes();
    await handler(post(body), res);
    expect(res.statusCode).toBe(400);
    expect(created).toHaveLength(0);
  });

  it("accepts a name of exactly 40 characters", async () => {
    const res = makeRes();
    await handler(post({ name: "x".repeat(40) }), res);
    expect(res.statusCode).toBe(201);
  });

  it("counts characters, not UTF-16 units, so 40 emoji or Hebrew letters are fine", async () => {
    for (const name of ["😀".repeat(40), "א".repeat(40)]) {
      const res = makeRes();
      await handler(post({ name }), res);
      expect(res.statusCode).toBe(201);
    }
  });

  it("explains why a name was refused", async () => {
    const cases = [
      [{ name: "   " }, "empty"],
      [{ name: "x".repeat(41) }, "too_long"],
      [{ name: "Join http://spam.example now" }, "link"],
    ];
    for (const [body, reason] of cases) {
      const res = makeRes();
      await handler(post(body), res);
      expect(res.statusCode).toBe(400);
      expect(res.body).toEqual({ error: "Invalid room name", reason });
    }
    expect(created).toHaveLength(0);
  });

  it("refuses the advertising name that was created in production", async () => {
    const res = makeRes();
    await handler(post({ name: "Muse Invite Code LFBHF1 https://muse.ai/join 双方各得10亿 tokens" }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.reason).toBe("too_long");
    const res2 = makeRes();
    await handler(post({ name: "Muse https://muse.ai/join" }), res2);
    expect(res2.statusCode).toBe(400);
    expect(res2.body.reason).toBe("link");
    expect(created).toHaveLength(0);
  });

  it.each([
    "wa.me/123",
    "t.me/spamchannel",
    "WWW.EXAMPLE.ORG",
    "visit shop.com today",
    "go to bit.ly",
  ])("refuses names with links or web addresses: %s", async (name) => {
    const res = makeRes();
    await handler(post({ name }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.reason).toBe("link");
  });

  it.each([
    "The Glazers",
    "משפחת כהן",
    "Mr.Smith's home",
    "Dr. Cohen & Sons",
    "Home 2.0",
    "It's mine",
  ])("still accepts ordinary names: %s", async (name) => {
    const res = makeRes();
    await handler(post({ name }), res);
    expect(res.statusCode).toBe(201);
  });

  it("stores injection-style strings as plain text and never builds a query from the name", async () => {
    const payloads = [
      "'; DROP TABLE rooms; --",
      "<script>alert(1)</script>",
      '" onmouseover="alert(1)',
      "{{7*7}} ${process.env.X}",
      "../../etc/passwd",
    ];
    for (const name of payloads) {
      const res = makeRes();
      await handler(post({ name }), res);
      expect(res.statusCode).toBe(201);
      expect(res.body.name).toBe(name);
    }
  });

  it("strips invisible and bidi-override characters and collapses spaces before saving", async () => {
    const res = makeRes();
    await handler(post({ name: "  The\u202E  \u200Bfamily\u0007   home " }), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.name).toBe("The family home");
  });

  it("retries with a new code when the code already exists", async () => {
    createImpl = async (code) => {
      if (code === "CODE01" || code === "CODE02") {
        throw Object.assign(new Error("exists"), { code: 6 });
      }
    };
    const res = makeRes();
    await handler(post({ name: "Home" }), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.roomId).toBe("CODE03");
  });

  it("returns 503 when every code attempt collides", async () => {
    createImpl = async () => {
      throw Object.assign(new Error("ALREADY_EXISTS"), { code: "already-exists" });
    };
    const res = makeRes();
    await handler(post({ name: "Home" }), res);
    expect(res.statusCode).toBe(503);
    expect(generateRoomCode).toHaveBeenCalledTimes(8);
  });

  it("returns 500 'Server misconfigured' when the Firebase credential is missing", async () => {
    getFirestore.mockImplementation(() => {
      throw new Error("Missing FIREBASE_SERVICE_ACCOUNT env var");
    });
    const res = makeRes();
    await handler(post({ name: "Home" }), res);
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toBe("Server misconfigured");
  });

  it("returns a generic 500 for other database errors without leaking details", async () => {
    createImpl = async () => { throw new Error("PERMISSION_DENIED: secret detail"); };
    const res = makeRes();
    await handler(post({ name: "Home" }), res);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: "Failed to create room" });
  });
});
