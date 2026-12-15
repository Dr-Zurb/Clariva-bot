import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAttachmentFileStore } from "@/lib/cockpit/attachment-file-store";

const requestLink = vi.fn();
const mockFetch = vi.fn();
const revoke = vi.fn();
let made = 0;

beforeEach(() => {
  made = 0;
  requestLink.mockReset();
  requestLink.mockImplementation(async (id: string) => `https://signed/${id}`);
  mockFetch.mockReset();
  mockFetch.mockImplementation(async () => new Response("bytes"));
  vi.stubGlobal("fetch", mockFetch);
  URL.createObjectURL = () => `blob:${++made}`;
  URL.revokeObjectURL = revoke;
  revoke.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("attachment file store", () => {
  it("fetches a file once, however many times it is asked for", async () => {
    const store = createAttachmentFileStore(requestLink);
    expect(store.peek("a")).toBeNull();
    store.prefetch("a");
    const [first, second] = await Promise.all([
      store.load("a"),
      store.load("a"),
    ]);
    expect(first).toBe("blob:1");
    expect(second).toBe("blob:1");
    expect(await store.load("a")).toBe("blob:1");
    expect(store.peek("a")).toBe("blob:1");
    expect(mockFetch).toHaveBeenCalledTimes(1);
    // The browser must not keep its own copy of a patient's file.
    expect(mockFetch.mock.calls[0]![1]).toMatchObject({ cache: "no-store" });
  });

  it("reuses a link for 4 minutes, and asks again when told to", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    const store = createAttachmentFileStore(requestLink);
    await store.link("a");
    await store.link("a");
    expect(requestLink).toHaveBeenCalledTimes(1);
    await store.link("a", { renew: true });
    expect(requestLink).toHaveBeenCalledTimes(2);
    now.mockReturnValue(1_000_000 + 5 * 60 * 1000);
    await store.link("a");
    expect(requestLink).toHaveBeenCalledTimes(3);
  });

  it("asks for a new link after a failed fetch", async () => {
    const store = createAttachmentFileStore(requestLink);
    mockFetch.mockResolvedValueOnce(new Response("", { status: 400 }));
    await expect(store.load("a")).rejects.toThrow();
    expect(store.peek("a")).toBeNull();
    expect(await store.load("a")).toBe("blob:1");
    expect(requestLink).toHaveBeenCalledTimes(2);
  });

  it("lets go of everything when the visit is left", async () => {
    const store = createAttachmentFileStore(requestLink);
    await store.load("a");
    let arrive: (response: Response) => void = () => undefined;
    mockFetch.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          arrive = resolve;
        })
    );
    const late = store.load("b");
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(2));

    store.clear();
    expect(revoke).toHaveBeenCalledWith("blob:1");
    expect(store.peek("a")).toBeNull();
    expect(mockFetch.mock.calls[1]![1].signal.aborted).toBe(true);
    // A file still on its way is not kept when it lands.
    arrive(new Response("late"));
    await expect(late).rejects.toThrow();
    expect(store.peek("b")).toBeNull();

    // The store works again, as when React mounts a strip twice.
    expect(await store.load("a")).toBe("blob:2");
  });

  it("keeps a file this device uploaded instead of fetching it back", async () => {
    const store = createAttachmentFileStore(requestLink);
    await store.put("a", new Blob(["x"], { type: "image/jpeg" }));
    expect(await store.load("a")).toBe("blob:1");
    expect(mockFetch).not.toHaveBeenCalled();
    store.drop("a");
    expect(store.peek("a")).toBeNull();
  });

  it("does not fetch ahead when the device saves data", async () => {
    vi.stubGlobal("navigator", { connection: { saveData: true } });
    const store = createAttachmentFileStore(requestLink);
    store.prefetch("a");
    await Promise.resolve();
    expect(requestLink).not.toHaveBeenCalled();
    expect(await store.load("a")).toBe("blob:1");
  });
});
