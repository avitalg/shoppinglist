// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Regression guard for the production outage where /api/create-room returned 500
// because FIREBASE_SERVICE_ACCOUNT was never set on Vercel. Uses the real module.
const apps = [];
const initializeApp = vi.fn(() => { apps.push({}); });
const cert = vi.fn((sa) => ({ cert: sa }));
vi.mock("firebase-admin/app", () => ({
  getApps: () => apps,
  initializeApp,
  cert,
}));
vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => ({ fake: "firestore" }),
}));

const { generateRoomCode, getFirestore } = await import("../api/_firebaseAdmin.js");

const account = { type: "service_account", project_id: "demo", private_key: "-----KEY-----", client_email: "a@b.c" };

describe("firebase admin config", () => {
  const saved = { sa: process.env.FIREBASE_SERVICE_ACCOUNT, vercel: process.env.VERCEL_ENV };

  beforeEach(() => {
    apps.length = 0;
    vi.clearAllMocks();
    // In production the module never falls back to a local .env.local, so the
    // result doesn't depend on the developer's machine.
    process.env.VERCEL_ENV = "production";
  });
  afterEach(() => {
    for (const [key, value] of [["FIREBASE_SERVICE_ACCOUNT", saved.sa], ["VERCEL_ENV", saved.vercel]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("fails loudly with a message create-room maps to 'Server misconfigured'", () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    expect(() => getFirestore()).toThrow(/FIREBASE_SERVICE_ACCOUNT/);
    expect(initializeApp).not.toHaveBeenCalled();
  });

  it("fails when the value is not a usable service account", () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = "not json";
    expect(() => getFirestore()).toThrow(/FIREBASE_SERVICE_ACCOUNT/);
  });

  it("initializes once from the JSON service account", () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify(account);
    getFirestore();
    getFirestore();
    expect(cert).toHaveBeenCalledWith(account);
    expect(initializeApp).toHaveBeenCalledTimes(1);
  });

  it("accepts a JSON-encoded string wrapping the account", () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify(JSON.stringify(account));
    getFirestore();
    expect(cert).toHaveBeenCalledWith(account);
  });

  it("generates 6-character A-Z0-9 codes that match the Firestore rules", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateRoomCode()).toMatch(/^[A-Z0-9]{6}$/);
    }
  });
});
