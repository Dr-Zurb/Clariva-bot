import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchPatients } from "@/lib/search/patients";

const fetchMock = vi.fn();

const sentQuery = () =>
  new URL(fetchMock.mock.calls[0][0], "http://localhost").searchParams;

describe("searchPatients", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            data: {
              patients: [
                { id: "p1", name: "Test Patient", phone: "", created_at: "2026-01-01" },
              ],
              total: 1,
              page: 1,
              pageSize: 8,
            },
          }),
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends the typed text and asks for 8, not for the whole list", async () => {
    const hits = await searchPatients("tok", "  test pat ");
    expect(hits).toEqual([{ id: "p1", name: "Test Patient", phone: null, igHandle: null }]);
    expect(Object.fromEntries(sentQuery())).toEqual({
      q: "test pat",
      page: "1",
      pageSize: "8",
    });
  });

  it.each([
    ["90000 12-345", "9000012345"],
    ["+91 (90000) 12345", "919000012345"],
    ["P-00012", "P-00012"],
    ["Test 2", "Test 2"],
  ])("sends %s as %s", async (typed, sent) => {
    await searchPatients("tok", typed);
    expect(sentQuery().get("q")).toBe(sent);
  });

  it("does not call the server for a search cancelled while typing", async () => {
    const controller = new AbortController();
    const search = searchPatients("tok", "te", controller.signal);
    controller.abort();
    await expect(search).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when the server fails, so the palette can say so", async () => {
    fetchMock.mockResolvedValue(new Response("Internal Server Error", { status: 500 }));
    await expect(searchPatients("tok", "test")).rejects.toThrow();
  });
});
