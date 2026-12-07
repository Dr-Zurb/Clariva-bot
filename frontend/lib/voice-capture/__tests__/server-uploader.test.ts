/**
 * bvr-11 §1.7 — the real uploader: permission, upload, confirm; a new run is
 * registered when the server does not know it; final refusals stop the
 * recorder; anything else is retried.
 */

import { VoiceCaptureApiError } from "../client";
import { createServerUploader, type SignedUploader } from "../server-uploader";
import type { VoicePiece } from "../types";

const api = vi.hoisted(() => ({
  startVoiceStretch: vi.fn(),
  requestVoicePieceUpload: vi.fn(),
  confirmVoicePiece: vi.fn(),
}));

vi.mock("../client", async (importOriginal) => {
  const real = await importOriginal<typeof import("../client")>();
  return { ...real, ...api };
});

const piece = (seq: number, stretch = 1_796_558_000_000): VoicePiece => ({
  key: `sess-1|${stretch}|${seq}`,
  sessionId: "sess-1",
  stretch,
  seq,
  mimeType: "audio/webm",
  blob: new Blob(["x"]),
  cutAt: 0,
});

function storage(): SignedUploader & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async upload(bucket, path, token, _blob, contentType) {
      calls.push(`${bucket}:${path}:${token}:${contentType}`);
    },
  };
}

const PERM = { bucket: "consult-voice", path: "sess-1/pieces/1/000000.webm", token: "up-tok" };

beforeEach(() => {
  api.startVoiceStretch.mockReset().mockResolvedValue(undefined);
  api.requestVoicePieceUpload.mockReset().mockResolvedValue(PERM);
  api.confirmVoicePiece.mockReset().mockResolvedValue(undefined);
});

describe("createServerUploader", () => {
  it("asks, uploads with the piece's type, confirms, using the latest token", async () => {
    let token = "t1";
    const st = storage();
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => token, storage: st });
    await expect(upload(piece(0))).resolves.toEqual({ outcome: "confirmed" });
    expect(api.requestVoicePieceUpload).toHaveBeenCalledWith("sess-1", "t1", {
      stretch: 1_796_558_000_000,
      seq: 0,
      mimeType: "audio/webm",
    });
    expect(st.calls).toEqual(["consult-voice:sess-1/pieces/1/000000.webm:up-tok:audio/webm"]);
    token = "t2"; // refreshed
    await upload(piece(1));
    expect(api.confirmVoicePiece).toHaveBeenLastCalledWith("sess-1", "t2", expect.objectContaining({ seq: 1 }));
  });

  it("registers a run the server does not know, once, then sends", async () => {
    api.requestVoicePieceUpload
      .mockRejectedValueOnce(new VoiceCaptureApiError(409, "VOICE_CAPTURE_UNKNOWN_STRETCH"))
      .mockResolvedValue(PERM);
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: storage() });
    await expect(upload(piece(0))).resolves.toEqual({ outcome: "confirmed" });
    await upload(piece(1));
    expect(api.startVoiceStretch).toHaveBeenCalledTimes(1);
    expect(api.startVoiceStretch).toHaveBeenCalledWith("sess-1", "t", 1_796_558_000_000);
  });

  it.each([
    [409, "VOICE_CAPTURE_CLOSED"],
    [409, "VOICE_CAPTURE_MAX_LENGTH"],
    [409, "VOICE_CAPTURE_ANOTHER_RECORDER"],
    [409, "VOICE_CAPTURE_NO_CONSENT"],
    [409, "RECORDING_OFF"],
    [404, "NotFoundError"],
  ])("a %s %s is final: refused, and the caller is told", async (status, code) => {
    api.requestVoicePieceUpload.mockRejectedValue(new VoiceCaptureApiError(status, code));
    const onRefused = vi.fn();
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: storage(), onRefused });
    await expect(upload(piece(0))).resolves.toEqual({ outcome: "refused" });
    expect(onRefused).toHaveBeenCalledWith(code);
  });

  it("a piece cut during a pause is dropped: it leaves the device, the recorder goes on (bvr-12)", async () => {
    api.confirmVoicePiece.mockRejectedValue(new VoiceCaptureApiError(409, "VOICE_CAPTURE_PAUSED"));
    const onRefused = vi.fn();
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: storage(), onRefused });
    await expect(upload(piece(0))).resolves.toEqual({ outcome: "confirmed" });
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("a withdrawal while registering a run is final", async () => {
    api.requestVoicePieceUpload.mockRejectedValue(new VoiceCaptureApiError(409, "VOICE_CAPTURE_UNKNOWN_STRETCH"));
    api.startVoiceStretch.mockRejectedValue(new VoiceCaptureApiError(409, "VOICE_CAPTURE_NO_CONSENT"));
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: storage() });
    await expect(upload(piece(0))).resolves.toEqual({ outcome: "refused" });
  });

  it.each([
    ["a network failure", new TypeError("fetch failed")],
    ["a server error", new VoiceCaptureApiError(500, "InternalError")],
    ["a piece not found yet", new VoiceCaptureApiError(400, "ValidationError")],
    ["a consult not live yet", new VoiceCaptureApiError(409, "VOICE_CAPTURE_SESSION_NOT_LIVE")],
  ])("%s is retried (thrown)", async (_label, err) => {
    api.confirmVoicePiece.mockRejectedValue(err);
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: storage() });
    await expect(upload(piece(0))).rejects.toBeDefined();
  });

  it("a failed storage upload is retried, and nothing is confirmed", async () => {
    const st: SignedUploader = { upload: async () => Promise.reject(new Error("upload failed")) };
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => "t", storage: st });
    await expect(upload(piece(0))).rejects.toThrow();
    expect(api.confirmVoicePiece).not.toHaveBeenCalled();
  });

  it("with no token, it waits (retry) and calls nothing", async () => {
    const upload = createServerUploader({ sessionId: "sess-1", getToken: () => null, storage: storage() });
    await expect(upload(piece(0))).rejects.toThrow();
    expect(api.requestVoicePieceUpload).not.toHaveBeenCalled();
  });
});
