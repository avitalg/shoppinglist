import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { byText, click, mount, type } from "./testUtils.jsx";

vi.mock("../firebase.js", () => ({ db: {}, doc: () => ({}), getDoc: vi.fn() }));
vi.mock("../analytics.js", () => ({ trackEvent: vi.fn(), inviteUrl: () => "https://example.test" }));

const { default: JoinScreen } = await import("../components/JoinScreen.jsx");
const { CookieConsentContext } = await import("../components/CookieBar.jsx");
const { default: TermsPage } = await import("../components/TermsPage.jsx");

const jsonResponse = (status, body) => ({ ok: status < 300, status, json: async () => body });

describe("terms line and optional analytics opt-in on create/join", () => {
  let view;
  let onJoin;
  let grantAnalytics;

  async function render(consentCtx, lang = "en") {
    view = await mount(
      <CookieConsentContext.Provider value={{ openSettings() {}, grantAnalytics, ...consentCtx }}>
        <MemoryRouter initialEntries={["/"]}>
          <JoinScreen onJoin={onJoin} lang={lang} onLangChange={() => {}} />
        </MemoryRouter>
      </CookieConsentContext.Provider>,
      lang,
    );
  }
  const box = () => document.querySelector(".home-consent input[type=checkbox]");
  const nameInput = () => document.querySelector('input[placeholder^="Shopping space name"]');
  async function createSpace() {
    await type(nameInput(), "The Glazers");
    await click(byText("button", "Create space"));
  }

  beforeEach(() => {
    localStorage.clear();
    onJoin = vi.fn();
    grantAnalytics = vi.fn();
    global.fetch = vi.fn().mockResolvedValue(jsonResponse(201, { roomId: "ABC123", name: "The Glazers" }));
  });
  afterEach(() => {
    view?.unmount();
    delete global.fetch;
  });

  it("links the Terms and the Privacy Policy for everyone", async () => {
    await render({ regime: "other", regionReady: true, consent: null });
    const line = document.querySelector(".home-terms");
    expect(line.textContent).toContain("By creating or joining a space you agree to our");
    expect(line.querySelector('a[href="/terms"]')).not.toBeNull();
    expect(line.querySelector('a[href="/privacy"]')).not.toBeNull();
  });

  it("offers an unticked analytics box to EU/UK visitors who have not chosen yet", async () => {
    await render({ regime: "consent", regionReady: true, consent: null });
    expect(box()).not.toBeNull();
    expect(box().checked).toBe(false);
  });

  it("also asks when the region is unknown (treated like the EU)", async () => {
    await render({ regime: null, regionReady: true, consent: null });
    expect(box()).not.toBeNull();
  });

  it.each([
    ["US visitors", { regime: "us", regionReady: true, consent: null }],
    ["other regions", { regime: "other", regionReady: true, consent: null }],
    ["EU visitors who already accepted", { regime: "consent", regionReady: true, consent: "granted" }],
    ["EU visitors who already rejected", { regime: "consent", regionReady: true, consent: "denied" }],
    ["before the region is known", { regime: undefined, regionReady: false, consent: null }],
  ])("does not show the box for %s", async (_name, ctx) => {
    await render(ctx);
    expect(box()).toBeNull();
  });

  it("grants analytics only when the box is ticked and the space is created", async () => {
    await render({ regime: "consent", regionReady: true, consent: null });
    await click(box());
    await createSpace();
    expect(onJoin).toHaveBeenCalled();
    expect(grantAnalytics).toHaveBeenCalledTimes(1);
  });

  it("never grants analytics just because the space was created (box left unticked)", async () => {
    await render({ regime: "consent", regionReady: true, consent: null });
    await createSpace();
    expect(onJoin).toHaveBeenCalled();
    expect(grantAnalytics).not.toHaveBeenCalled();
  });

  it("does not grant analytics when creating the space fails", async () => {
    fetch.mockResolvedValue(jsonResponse(500, { error: "x" }));
    await render({ regime: "consent", regionReady: true, consent: null });
    await click(box());
    await createSpace();
    expect(onJoin).not.toHaveBeenCalled();
    expect(grantAnalytics).not.toHaveBeenCalled();
  });

  it("shows the Hebrew wording on the Hebrew home page", async () => {
    await render({ regime: "consent", regionReady: true, consent: null }, "he");
    expect(document.querySelector(".home-terms").textContent).toContain("תנאי השימוש");
    expect(document.querySelector(".home-consent").textContent).toContain("עוגיות אנליטיקה");
  });
});

describe("Terms page", () => {
  let view;
  afterEach(() => view?.unmount());

  it("states that analytics cookies are optional and separate from the terms", async () => {
    document.head.appendChild(document.createElement("title")); // usePageMeta updates an existing <title>
    view = await mount(
      <CookieConsentContext.Provider value={{ openSettings() {}, regime: "consent", regionReady: true }}>
        <MemoryRouter initialEntries={["/terms"]}>
          <TermsPage lang="en" onLangChange={() => {}} session={null} />
        </MemoryRouter>
      </CookieConsentContext.Provider>,
    );
    const text = document.body.textContent;
    expect(document.querySelector("h1").textContent).toBe("Terms of Use");
    expect(text).toContain("optional and separate from these terms");
    expect(text).toContain("does not depend on allowing analytics");
    expect(document.title).toContain("Terms of Use");
  });
});
