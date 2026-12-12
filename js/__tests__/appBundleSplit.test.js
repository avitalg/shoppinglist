// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Keeps the landing page light: Firestore and the blog content must stay out of the
// entry bundle (PageSpeed "reduce unused JavaScript"). Static check on the sources.
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../App.jsx");
const join = read("../components/JoinScreen.jsx");

describe("entry bundle stays small", () => {
  it("App loads every screen except the landing page lazily", () => {
    for (const name of ["ListsView", "ListDetail", "HistoryView", "AboutPage", "FaqPage", "PrivacyPage", "BlogIndexPage", "BlogArticlePage"]) {
      expect(app).toMatch(new RegExp(`const ${name}\\s*=\\s*lazy\\(`));
      expect(app).not.toMatch(new RegExp(`^import ${name}\\b`, "m"));
    }
  });

  it("App does not statically import Firestore-backed modules", () => {
    expect(app).not.toMatch(/^import .*firebase\.js/m);
    expect(app).not.toMatch(/^import .*syncPendingChecks\.js/m);
  });

  it("JoinScreen loads Firestore only on demand", () => {
    expect(join).not.toMatch(/^import .*firebase\.js/m);
    expect(join).toMatch(/import\("\.\.\/firebase\.js"\)/);
  });
});
