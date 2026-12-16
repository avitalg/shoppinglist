import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { byText, click, mount, type } from "./testUtils.jsx";

const getDoc = vi.fn();
vi.mock("../firebase.js", () => ({
  db: {},
  doc: (_db, ...path) => ({ path: path.join("/") }),
  getDoc: (...args) => getDoc(...args),
}));

const trackEvent = vi.fn();
vi.mock("../analytics.js", () => ({
  trackEvent: (...args) => trackEvent(...args),
  inviteUrl: () => "https://example.test",
}));

const { default: JoinScreen } = await import("../components/JoinScreen.jsx");

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe("JoinScreen create space", () => {
  let view;
  let onJoin;

  async function render() {
    view = await mount(
      <MemoryRouter initialEntries={["/"]}>
        <JoinScreen onJoin={onJoin} lang="en" onLangChange={() => {}} />
      </MemoryRouter>,
    );
  }
  const nameInput = () => document.querySelector('input[placeholder^="Shopping space name"]');
  const createButton = () => byText("button", "Create space");
  const errorText = () => document.body.textContent;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    onJoin = vi.fn();
    global.fetch = vi.fn();
  });
  afterEach(() => {
    view?.unmount();
    delete global.fetch;
  });

  it("creates a space through the API and enters it", async () => {
    fetch.mockResolvedValue(jsonResponse(201, { roomId: "ABC123", name: "The Glazers" }));
    await render();

    await type(nameInput(), "  The Glazers ");
    await click(createButton());

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/create-room");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ name: "The Glazers" });
    expect(onJoin).toHaveBeenCalledWith({ roomId: "ABC123", roomName: "The Glazers" });
    expect(trackEvent).toHaveBeenCalledWith("create_room");
    expect(trackEvent).not.toHaveBeenCalledWith("create_room_failed", expect.anything());
  });

  it("refuses a name with a link before calling the API", async () => {
    await render();
    await type(nameInput(), "Muse https://muse.ai/join");
    await click(createButton());

    expect(fetch).not.toHaveBeenCalled();
    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain("Names can’t contain links");
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason: "name_link" }));
  });

  it("limits the name field to 40 characters", async () => {
    await render();
    expect(nameInput().maxLength).toBe(40);
  });

  it("shows a clear message when the server refuses the name", async () => {
    fetch.mockResolvedValue(jsonResponse(400, { error: "Invalid room name", reason: "too_long" }));
    await render();
    await type(nameInput(), "A fine name");
    await click(createButton());

    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain("Names can be up to 40 characters");
  });

  it("sends the cleaned name, not the raw input", async () => {
    fetch.mockResolvedValue(jsonResponse(201, { roomId: "ABC123", name: "The Glazers" }));
    await render();
    await type(nameInput(), "  The\u200B   Glazers ");
    await click(createButton());

    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ name: "The Glazers" });
  });

  it("asks for a name and does not call the API when it is empty", async () => {
    await render();
    await click(createButton());

    expect(fetch).not.toHaveBeenCalled();
    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain("Enter a shopping space name");
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason: "empty_name" }));
  });

  it.each([
    [500, { error: "Server misconfigured" }, "server"],
    [503, { error: "Could not allocate room code" }, "no_code"],
    [403, { error: "Access denied" }, "bot"],
    [400, { error: "Invalid room name" }, "invalid"],
  ])("shows the server error and reports reason for HTTP %i", async (status, body, reason) => {
    fetch.mockResolvedValue(jsonResponse(status, body));
    await render();
    await type(nameInput(), "Home");
    await click(createButton());

    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain(body.error);
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason, status }));
  });

  it("shows a friendly message when the server reply is not JSON", async () => {
    fetch.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error("bad json"); } });
    await render();
    await type(nameInput(), "Home");
    await click(createButton());

    expect(errorText()).toContain("Failed to create shopping space");
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason: "server", status: 502 }));
  });

  it("treats a success reply without a code as a failure", async () => {
    fetch.mockResolvedValue(jsonResponse(201, {}));
    await render();
    await type(nameInput(), "Home");
    await click(createButton());

    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain("Failed to create shopping space");
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason: "bad_response" }));
  });

  it("reports a network failure when the request itself throws", async () => {
    fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await render();
    await type(nameInput(), "Home");
    await click(createButton());

    expect(onJoin).not.toHaveBeenCalled();
    expect(errorText()).toContain("Failed to create shopping space");
    expect(trackEvent).toHaveBeenCalledWith("create_room_failed", expect.objectContaining({ reason: "network" }));
  });

  it("lets the user retry after a failure", async () => {
    fetch
      .mockResolvedValueOnce(jsonResponse(500, { error: "Failed to create room" }))
      .mockResolvedValueOnce(jsonResponse(201, { roomId: "ZZZ999", name: "Home" }));
    await render();
    await type(nameInput(), "Home");
    await click(createButton());
    expect(onJoin).not.toHaveBeenCalled();

    await click(createButton());
    expect(onJoin).toHaveBeenCalledWith({ roomId: "ZZZ999", roomName: "Home" });
    expect(errorText()).not.toContain("Failed to create room");
  });
});

describe("JoinScreen join by code", () => {
  let view;
  let onJoin;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    onJoin = vi.fn();
  });
  afterEach(() => view?.unmount());

  async function render() {
    view = await mount(
      <MemoryRouter initialEntries={["/"]}>
        <JoinScreen onJoin={onJoin} lang="en" onLangChange={() => {}} />
      </MemoryRouter>,
    );
  }
  const codeInput = () => document.querySelector('input[placeholder="Space code"]');

  it("does not query Firestore for a malformed code", async () => {
    await render();
    await type(codeInput(), "ABCD");
    await click(byText("button", "Join"));

    expect(getDoc).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Enter a valid");
    expect(trackEvent).toHaveBeenCalledWith("join_room_failed", expect.objectContaining({ reason: "invalid", detail: "too_short" }));
  });

  it("normalizes a sloppy code before looking it up", async () => {
    getDoc.mockResolvedValue({ exists: () => true, data: () => ({ name: "Home" }) });
    await render();
    await type(codeInput(), "ab-12cd");
    await click(byText("button", "Join"));

    expect(getDoc).toHaveBeenCalledWith({ path: "rooms/AB12CD" });
    expect(onJoin).toHaveBeenCalledWith({ roomId: "AB12CD", roomName: "Home" });
  });

  it("says the space was not found when the code does not exist", async () => {
    getDoc.mockResolvedValue({ exists: () => false });
    await render();
    await type(codeInput(), "ZZZZZZ");
    await click(byText("button", "Join"));

    expect(onJoin).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith("join_room_failed", expect.objectContaining({ reason: "not_found" }));
  });
});
