import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { byLabel, click, mount } from "./testUtils.jsx";

const deleteDoc = vi.fn();
const updateDoc = vi.fn();
let listsSnapshot = [];
let detailData;

vi.mock("../firebase.js", () => ({
  db: {},
  doc: (_db, ...path) => ({ path: path.join("/") }),
  collection: (_db, ...path) => ({ path: path.join("/") }),
  query: (ref) => ref,
  orderBy: () => ({}),
  serverTimestamp: () => "TS",
  addDoc: vi.fn(),
  setDoc: vi.fn(),
  runTransaction: vi.fn(),
  increment: vi.fn(),
  deleteDoc: (...args) => deleteDoc(...args),
  updateDoc: (...args) => updateDoc(...args),
  onSnapshot: (ref, optionsOrCb, maybeCb) => {
    // Lists screen: onSnapshot(query, onNext, onError)
    if (ref.path === "rooms/ROOM01/lists") {
      optionsOrCb({ docs: listsSnapshot.map((l) => ({ id: l.id, data: () => l })) });
      return () => {};
    }
    // List detail: onSnapshot(docRef, options, onNext) — or a plain callback for history.
    if (typeof optionsOrCb === "function") {
      optionsOrCb({ docs: [] });
      return () => {};
    }
    maybeCb({ exists: () => true, id: detailData.id, metadata: { fromCache: false }, data: () => detailData });
    return () => {};
  },
}));

const trackEvent = vi.fn();
vi.mock("../analytics.js", () => ({
  trackEvent: (...args) => trackEvent(...args),
  mapVoiceError: () => "unknown",
  inviteUrl: () => "https://example.test",
}));
vi.mock("../flags.js", () => ({ useRecordGroceriesEnabled: () => false }));
vi.mock("../syncPendingChecks.js", () => ({
  syncPendingChecks: vi.fn(async () => ({ ok: true })),
}));

const { default: ListsView } = await import("../components/ListsView.jsx");
const { default: ListDetail } = await import("../components/ListDetail.jsx");

const session = { roomId: "ROOM01", roomName: "Home" };
const dialog = () => document.querySelector('[role="alertdialog"]');
const confirmButton = () => [...dialog().querySelectorAll("button")].find((b) => b.textContent.trim() === "Delete");
const cancelButton = () => [...dialog().querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel");

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  deleteDoc.mockResolvedValue(undefined);
  updateDoc.mockResolvedValue(undefined);
  listsSnapshot = [
    { id: "l1", name: "Weekend shop", status: "active", items: [{ id: "a", text: "Milk" }, { id: "b", text: "Eggs" }] },
    { id: "l2", name: "Party", status: "active", items: [] },
  ];
});

describe("removing a list from the lists screen", () => {
  let view;
  let onOpen;

  async function render() {
    onOpen = vi.fn();
    view = await mount(
      <MemoryRouter>
        <ListsView session={session} onOpen={onOpen} onHistory={() => {}} onLeave={() => {}} />
      </MemoryRouter>,
    );
  }
  afterEach(() => view?.unmount());

  const deleteButtons = () => [...document.querySelectorAll('[aria-label="Delete list"]')];

  it("asks for confirmation and names the list before deleting", async () => {
    await render();
    expect(deleteButtons()).toHaveLength(2);

    await click(deleteButtons()[0]);

    expect(dialog()).not.toBeNull();
    expect(dialog().textContent).toContain("Weekend shop");
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it("does not open the list when the delete button is tapped", async () => {
    await render();
    await click(deleteButtons()[0]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("deletes the right list after confirming", async () => {
    await render();
    await click(deleteButtons()[0]);
    await click(confirmButton());

    expect(deleteDoc).toHaveBeenCalledTimes(1);
    expect(deleteDoc).toHaveBeenCalledWith({ path: "rooms/ROOM01/lists/l1" });
    expect(trackEvent).toHaveBeenCalledWith("delete_list", { source: "lists", item_count: 2 });
    expect(dialog()).toBeNull();
    expect(document.body.textContent).not.toContain("Failed to delete list.");
  });

  it("keeps the list when the user cancels", async () => {
    await render();
    await click(deleteButtons()[1]);
    await click(cancelButton());

    expect(deleteDoc).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
    expect(document.body.textContent).toContain("Party");
  });

  it("keeps the list when the user presses Escape", async () => {
    await render();
    await click(deleteButtons()[0]);
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(deleteDoc).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
  });

  it("shows an error when the delete fails", async () => {
    deleteDoc.mockRejectedValue(new Error("permission-denied"));
    await render();
    await click(deleteButtons()[0]);
    await click(confirmButton());

    expect(document.body.textContent).toContain("Failed to delete list.");
    expect(trackEvent).not.toHaveBeenCalledWith("delete_list", expect.anything());
  });
});

describe("removing a list from the list screen", () => {
  let view;
  let onBack;

  async function render() {
    onBack = vi.fn();
    detailData = {
      id: "l1",
      name: "Weekend shop",
      status: "active",
      items: [{ id: "milk", text: "Milk", checked: false, category: "dairy" }],
    };
    view = await mount(<ListDetail list={detailData} session={session} onBack={onBack} />);
  }
  afterEach(() => view?.unmount());

  it("deletes the list and returns to the lists screen after confirming", async () => {
    await render();
    await click(byLabel("Delete list"));
    expect(dialog().textContent).toContain("Weekend shop");

    await click(confirmButton());

    expect(deleteDoc).toHaveBeenCalledWith({ path: "rooms/ROOM01/lists/l1" });
    expect(trackEvent).toHaveBeenCalledWith("delete_list", { source: "detail", item_count: 1 });
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the user cancels", async () => {
    await render();
    await click(byLabel("Delete list"));
    await click(cancelButton());

    expect(deleteDoc).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
  });

  it("stays on the list and shows an error when the delete fails", async () => {
    deleteDoc.mockRejectedValue(new Error("network"));
    await render();
    await click(byLabel("Delete list"));
    await click(confirmButton());

    expect(onBack).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Failed to delete list.");
  });

  it("archives instead of deleting when the archive button is used", async () => {
    await render();
    await click(byLabel("Archive list"));

    expect(updateDoc).toHaveBeenCalledWith({ path: "rooms/ROOM01/lists/l1" }, { status: "archived" });
    expect(deleteDoc).not.toHaveBeenCalled();
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
