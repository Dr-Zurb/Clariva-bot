/**
 * bvr-10 — useVoiceRecorder owns one recorder per consult.
 */

import { act, renderHook } from "@testing-library/react";
import { useVoiceRecorder } from "../useVoiceRecorder";
import { createMemoryPieceStore } from "@/lib/voice-capture/piece-store";

const NOT_SUPPORTED = {
  supported: false,
  reason: "browser_not_supported" as const,
  requestMimeType: null,
  bareMimeType: null,
};

describe("useVoiceRecorder", () => {
  const uploader = async () => ({ outcome: "confirmed" as const });

  it("creates no recorder until the consult is known", () => {
    const { result } = renderHook(() => useVoiceRecorder({ sessionId: null, uploader }));
    expect(result.current.recorder).toBeNull();
    expect(result.current.state.status).toBe("idle");
  });

  it("creates a recorder for the consult and shows its state", () => {
    const { result } = renderHook(() =>
      useVoiceRecorder({
        sessionId: "sess-1",
        uploader,
        overrides: { support: NOT_SUPPORTED, store: createMemoryPieceStore() },
      }),
    );
    expect(result.current.recorder).not.toBeNull();
    expect(result.current.state).toMatchObject({ status: "not_supported", reason: "browser_not_supported" });
  });

  it("on unmount, stops, keeps sending, then disposes; a new consult gets a new recorder", async () => {
    const { result, rerender, unmount } = renderHook(
      ({ id }) =>
        useVoiceRecorder({
          sessionId: id,
          uploader,
          overrides: { support: NOT_SUPPORTED, store: createMemoryPieceStore() },
        }),
      { initialProps: { id: "a" } },
    );
    const first = result.current.recorder!;
    const order: string[] = [];
    const stop = vi.spyOn(first, "stop").mockImplementation(async () => void order.push("stop"));
    const flush = vi.spyOn(first, "flush").mockImplementation(async () => (order.push("flush"), 0));
    const dispose = vi.spyOn(first, "dispose").mockImplementation(async () => void order.push("dispose"));
    await act(async () => rerender({ id: "b" }));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(stop).toHaveBeenCalled();
    expect(flush).toHaveBeenCalledWith(110_000);
    expect(dispose).toHaveBeenCalled();
    expect(order).toEqual(["stop", "flush", "dispose"]);
    expect(result.current.recorder).not.toBe(first);
    unmount();
  });
});
