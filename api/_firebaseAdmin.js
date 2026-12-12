import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";

/**
 * Initialize Firebase Admin once per serverless isolate.
 * Expects FIREBASE_SERVICE_ACCOUNT = full service-account JSON string.
 * Uses the modular Admin SDK — the default `firebase-admin` export no longer
 * exposes `.apps` / `.credential` / `.firestore` under ESM.
 */
export function getFirestore() {
  if (!getApps().length) {
    const serviceAccount = loadServiceAccount();
    if (!serviceAccount) {
      throw new Error("Missing FIREBASE_SERVICE_ACCOUNT env var");
    }
    initializeApp({
      credential: cert(serviceAccount),
    });
  }
  return getAdminFirestore();
}

function loadServiceAccount() {
  const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (fromEnv) {
    try {
      return parseServiceAccount(fromEnv);
    } catch {
      // Fall through to .env.local — vercel env pull format is often not
      // valid JSON until unwrapped the same way as the file contents.
    }
  }

  // `vercel env pull` writes the secret to .env.local, but `vercel dev` does
  // not always inject large JSON values into the serverless function isolate.
  if (process.env.VERCEL_ENV === "production") return null;

  try {
    const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../.env.local");
    const text = readFileSync(envPath, "utf8");
    const match = text.match(/^FIREBASE_SERVICE_ACCOUNT=(.*)$/m);
    if (!match) return null;
    return parseServiceAccount(match[1]);
  } catch {
    return null;
  }
}

/**
 * Accepts:
 * - a JSON object string
 * - a JSON-encoded string wrapping that object
 * - vercel env pull's one-line form: "{...}" with literal \n and raw quotes
 */
function parseServiceAccount(raw) {
  if (raw == null) throw new Error("empty service account");
  if (typeof raw === "object") return raw;

  let text = raw.trim();

  // Normal JSON object or JSON-encoded string.
  try {
    let parsed = JSON.parse(text);
    if (typeof parsed === "string") parsed = JSON.parse(parsed);
    if (parsed && typeof parsed === "object" && parsed.private_key) return parsed;
  } catch {
    // vercel env pull format below
  }

  // Strip surrounding quotes from dotenv-style values.
  if (text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1);
  }

  // Pull the PEM out first so converting structural \n to real newlines
  // does not put control characters inside the private_key JSON string.
  let pem = null;
  text = text.replace(/"private_key": "([^"]*)"/, (_, body) => {
    pem = body.replace(/\\n/g, "\n");
    return `"private_key": "__PEM__"`;
  });

  text = text.replace(/\\n/g, "\n");
  const parsed = JSON.parse(text);
  if (pem != null) parsed.private_key = pem;
  if (!parsed?.private_key) {
    throw new Error("service account JSON missing private_key");
  }
  return parsed;
}

const CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateRoomCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join("");
}
