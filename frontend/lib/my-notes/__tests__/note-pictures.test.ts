/** My notes: sending pictures, and showing them again. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotePictures, type PicturesApi } from "@/lib/my-notes/note-pictures";

const refusal = (status: number, message: string) => Object.assign(new Error(message), { status });
const offline = () => new TypeError("Failed to fetch");
const photo = new File(["photo"], "IMG_1.png", { type: "image/png" });

let api: { [K in keyof PicturesApi]: ReturnType<typeof vi.fn<PicturesApi[K]>> };
let pictures: NotePictures;
let size: { width: number; height: number };

const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  size = { width: 4000, height: 3000 };
  // jsdom has no pictures: only the sizes are real here.
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ ...size, close: vi.fn() })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done, type) =>
    done(new Blob(["small"], { type })),
  );
  URL.createObjectURL = vi.fn(() => "blob:small");
  api = {
    save: vi.fn(async () => undefined),
    link: vi.fn(async (id) => `https://files.example.test/${id}?${api.link.mock.calls.length}`),
  };
  pictures = new NotePictures(api);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("adding a picture", () => {
  it("shows it at once, sends a smaller JPEG, and is unsaved until that is done", async () => {
    let arrived = () => {};
    api.save.mockReturnValueOnce(new Promise((done) => (arrived = done)));
    const { id, ...sizes } = await pictures.add(photo);
    expect(sizes).toEqual({ width: 2000, height: 1500 });
    expect(pictures.view(id)).toEqual({ url: "blob:small", state: "saving" });
    expect(pictures.status()).toBe("saving");
    arrived();
    await wait();
    expect(pictures.view(id).state).toBe("shown");
    expect(pictures.status()).toBe("saved");
    const [sentId, sent] = api.save.mock.calls[0]!;
    expect([sentId, sent.type]).toEqual([id, "image/jpeg"]);
  });

  it("never makes a small picture bigger", async () => {
    size = { width: 300, height: 200 };
    expect(await pictures.add(photo)).toMatchObject({ width: 300, height: 200 });
  });

  it("keeps trying while the internet is away, and at once when it is back", async () => {
    api.save.mockRejectedValueOnce(offline()).mockRejectedValueOnce(offline());
    const { id } = await pictures.add(photo);
    await wait();
    expect(pictures.view(id)).toEqual({ url: "blob:small", state: "waiting" });
    expect(pictures.status()).toBe("waiting");
    await wait(10_000);
    expect(api.save).toHaveBeenCalledTimes(2);
    pictures.flush();
    await wait();
    expect(pictures.view(id).state).toBe("shown");
    expect(api.save).toHaveBeenCalledTimes(3);
  });

  it("gives the server's reason when it refuses, and stops", async () => {
    api.save.mockRejectedValueOnce(refusal(400, "You have 300 pictures. Remove some first."));
    const { id } = await pictures.add(photo);
    await wait(60_000);
    expect(pictures.view(id)).toMatchObject({ state: "refused", reason: expect.stringContaining("300") });
    expect(pictures.status()).toBe("saved");
    expect(api.save).toHaveBeenCalledTimes(1);
  });

  it("fails for a file that is not a picture, and sends nothing", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("no")));
    await expect(pictures.add(photo)).rejects.toThrow();
    expect(api.save).not.toHaveBeenCalled();
  });
});

describe("showing a saved picture", () => {
  it("asks for its link once, and again when the link has run out", async () => {
    await pictures.load("p");
    await pictures.load("p");
    expect(pictures.view("p")).toEqual({ url: "https://files.example.test/p?1", state: "shown" });
    await wait(3_600_000);
    await pictures.didNotShow("p");
    expect(pictures.view("p").url).toBe("https://files.example.test/p?2");
  });

  it("does not go round in circles when a new link does not work either", async () => {
    await pictures.load("p");
    await pictures.didNotShow("p");
    expect(pictures.view("p")).toEqual({ url: null, state: "gone" });
    expect(api.link).toHaveBeenCalledTimes(1);
  });

  it("can be tried again after it was not found", async () => {
    api.link.mockRejectedValueOnce(offline());
    await pictures.load("p");
    expect(pictures.view("p").state).toBe("gone");
    await pictures.tryAgain("p");
    expect(pictures.view("p").state).toBe("shown");
  });
});
