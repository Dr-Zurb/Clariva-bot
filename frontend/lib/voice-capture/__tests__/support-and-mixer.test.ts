/**
 * bvr-10 — which browsers may record, and the mixer.
 */

import { createVoiceMixer } from "../mixer";
import { detectVoiceCaptureSupport, isDesktopChromeOrEdge, type SupportEnv } from "../support";

const UA = {
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  winFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1",
  opera:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0",
};

function env(userAgent: string, patch: Partial<SupportEnv> = {}): SupportEnv {
  return {
    userAgent,
    isSecureContext: true,
    hasMediaRecorder: true,
    hasAudioContext: true,
    hasIndexedDb: true,
    isTypeSupported: (t) => t.startsWith("audio/webm"),
    ...patch,
  };
}

describe("browser support (BR-13, BR-14: computers first)", () => {
  it.each([
    ["macChrome", true],
    ["winEdge", true],
    ["macSafari", false],
    ["winFirefox", false],
    ["androidChrome", false],
    ["iphoneSafari", false],
    ["iphoneChrome", false],
    ["opera", false],
  ] as const)("%s → %s", (name, expected) => {
    expect(isDesktopChromeOrEdge(UA[name])).toBe(expected);
    expect(detectVoiceCaptureSupport(env(UA[name])).supported).toBe(expected);
  });

  it("a desktop UA that says it is mobile is not supported", () => {
    expect(detectVoiceCaptureSupport(env(UA.macChrome, { uaMobile: true })).supported).toBe(false);
  });

  it("an insecure page says why", () => {
    expect(detectVoiceCaptureSupport(env(UA.macChrome, { isSecureContext: false }))).toMatchObject({
      supported: false,
      reason: "insecure_context",
    });
  });

  it("missing recorder, audio, or device storage is not supported", () => {
    for (const patch of [{ hasMediaRecorder: false }, { hasAudioContext: false }, { hasIndexedDb: false }]) {
      expect(detectVoiceCaptureSupport(env(UA.macChrome, patch)).supported).toBe(false);
    }
  });

  it("picks the first format the browser takes, and sends the bare type", () => {
    expect(detectVoiceCaptureSupport(env(UA.macChrome))).toMatchObject({
      requestMimeType: "audio/webm;codecs=opus",
      bareMimeType: "audio/webm",
    });
    expect(
      detectVoiceCaptureSupport(env(UA.macChrome, { isTypeSupported: (t) => t === "audio/mp4" })),
    ).toMatchObject({ requestMimeType: "audio/mp4", bareMimeType: "audio/mp4" });
    expect(detectVoiceCaptureSupport(env(UA.macChrome, { isTypeSupported: () => false })).supported).toBe(false);
  });
});

describe("mixer", () => {
  function fakeContext() {
    const nodes: Array<{ kind: string; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; gain?: { value: number } }> = [];
    const node = (kind: string, extra: Record<string, unknown> = {}) => {
      const n = { kind, connect: vi.fn(), disconnect: vi.fn(), ...extra };
      nodes.push(n as never);
      return n;
    };
    const destination = { stream: { id: "mixed" } };
    const ctx = {
      state: "suspended",
      createMediaStreamDestination: () => destination,
      createMediaStreamSource: () => node("source"),
      createGain: () => node("gain", { gain: { value: 1 } }),
      resume: vi.fn(async () => {
        ctx.state = "running";
      }),
      close: vi.fn(async () => {}),
    };
    return { ctx, nodes, destination };
  }

  beforeEach(() => {
    vi.stubGlobal(
      "MediaStream",
      class {
        constructor(public tracks: unknown[]) {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const audio = { kind: "audio" } as MediaStreamTrack;

  it("mixes tracks into its own stream and never makes an audio element", async () => {
    const createElement = vi.spyOn(document, "createElement");
    const { ctx, destination } = fakeContext();
    const mixer = createVoiceMixer(() => ctx as unknown as AudioContext);
    mixer.addTrack({ id: "mic", track: audio });
    mixer.addTrack({ id: "patient", track: audio });
    expect(mixer.size).toBe(2);
    expect(mixer.stream).toBe(destination.stream);
    await mixer.resume();
    expect(ctx.resume).toHaveBeenCalled();
    expect(createElement).not.toHaveBeenCalledWith("audio");
    createElement.mockRestore();
  });

  it("ignores video tracks", () => {
    const { ctx } = fakeContext();
    const mixer = createVoiceMixer(() => ctx as unknown as AudioContext);
    mixer.addTrack({ id: "cam", track: { kind: "video" } as MediaStreamTrack });
    expect(mixer.size).toBe(0);
  });

  it("mutes one voice in the mix only, including one added after muting", () => {
    const { ctx, nodes } = fakeContext();
    const mixer = createVoiceMixer(() => ctx as unknown as AudioContext);
    mixer.addTrack({ id: "mic", track: audio });
    mixer.setMuted("mic", true);
    expect(nodes.filter((n) => n.kind === "gain")[0].gain?.value).toBe(0);
    mixer.addTrack({ id: "mic", track: audio }); // reconnect while muted
    const gains = nodes.filter((n) => n.kind === "gain");
    expect(gains[gains.length - 1].gain?.value).toBe(0);
    mixer.setMuted("mic", false);
    expect(gains[gains.length - 1].gain?.value).toBe(1);
  });

  it("removes a voice and closes cleanly", async () => {
    const { ctx, nodes } = fakeContext();
    const mixer = createVoiceMixer(() => ctx as unknown as AudioContext);
    mixer.addTrack({ id: "guest", track: audio });
    mixer.removeTrack("guest");
    expect(mixer.size).toBe(0);
    expect(nodes[0].disconnect).toHaveBeenCalled();
    await mixer.close();
    expect(ctx.close).toHaveBeenCalled();
    mixer.addTrack({ id: "late", track: audio });
    expect(mixer.size).toBe(0);
  });
});
