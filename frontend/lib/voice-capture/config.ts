/**
 * Consult voice capture — settings (browser-recording bvr-10).
 *
 * PROVISIONAL until the bvr-03 trial reports. The trial kit used the same
 * values; bvr-03's Notes will confirm or change the format order, the
 * piece length, and which browsers pass.
 */

/** About 32 kbps voice (BR-11). Browsers may treat this as a hint. */
export const VOICE_CAPTURE_BITS_PER_SECOND = 32_000;

/** A piece every 5 seconds: a closed tab loses seconds, not the consult (BC-4). */
export const VOICE_CAPTURE_PIECE_MS = 5_000;

/**
 * Two hours (BC-11, owner 6 Dec 2026). The server owns the validated value
 * and `bvr-11` passes it in; this is only the fallback.
 */
export const VOICE_CAPTURE_DEFAULT_MAX_MS = 2 * 60 * 60 * 1000;

/**
 * Pieces cut longer ago than this are dropped, not sent (bvr-10 §3.5).
 * The choice window is 24 hours after the consult ends (BR-5); a piece
 * older than that can no longer belong to a capture the server accepts.
 */
export const VOICE_CAPTURE_STALE_PIECE_MS = 24 * 60 * 60 * 1000;

/** Retry delays for a piece the server did not confirm. The last repeats. */
export const VOICE_CAPTURE_RETRY_DELAYS_MS = [1_000, 3_000, 10_000, 30_000] as const;

/**
 * Formats in order of preference, checked with `MediaRecorder.isTypeSupported`
 * at runtime. `bare` is what is sent to the server (bucket allows
 * audio/webm, audio/mp4, audio/ogg).
 */
export const VOICE_CAPTURE_FORMATS: ReadonlyArray<{ request: string; bare: string }> = [
  { request: "audio/webm;codecs=opus", bare: "audio/webm" },
  { request: "audio/mp4;codecs=mp4a.40.2", bare: "audio/mp4" },
  { request: "audio/mp4", bare: "audio/mp4" },
  { request: "audio/ogg;codecs=opus", bare: "audio/ogg" },
  { request: "audio/webm", bare: "audio/webm" },
];
