/**
 * The real piece uploader (browser-recording bvr-11 §1.7).
 *
 * For each piece: ask the server for a signed upload, upload the bytes
 * straight to storage, then confirm. A stretch the server does not know yet
 * (a new recorder run) is registered with `/start` first.
 *
 * Outcomes the recorder understands (bvr-10):
 *  - confirmed: the server has the piece.
 *  - refused:   the server will never take it. The recorder stops.
 *  - throw:     try again later. The piece stays on the device.
 *
 * A piece cut while the consult was paused (`VOICE_CAPTURE_PAUSED`, bvr-12)
 * is dropped: reported as confirmed so it leaves the device, without
 * stopping the recorder. The server never keeps paused audio.
 *
 * Uses the doctor's session token through `getToken`, read at every call so
 * a refreshed token is picked up. Never the Twilio token.
 */

import { createClient } from "@/lib/supabase/client";

import {
  VoiceCaptureApiError,
  confirmVoicePiece,
  requestVoicePieceUpload,
  startVoiceStretch,
} from "./client";
import type { VoicePieceUploader } from "./types";

/**
 * Server answers that will not change for this consult (CONTRACTS.md
 * "Consult voice capture"). Anything else is retried.
 */
const FINAL_CODES = new Set([
  "RECORDING_OFF",
  "VOICE_CAPTURE_CLOSED",
  "VOICE_CAPTURE_MAX_LENGTH",
  "VOICE_CAPTURE_ANOTHER_RECORDER",
  "VOICE_CAPTURE_NO_CONSENT",
  "VOICE_CAPTURE_WITHDRAWN",
]);

function isPausedPiece(err: unknown): boolean {
  return err instanceof VoiceCaptureApiError && err.status === 409 && err.code === "VOICE_CAPTURE_PAUSED";
}

function isFinal(err: unknown): boolean {
  if (!(err instanceof VoiceCaptureApiError)) return false;
  // 404: not this doctor's consult. 403: not allowed. Neither will change.
  if (err.status === 404 || err.status === 403) return true;
  return err.status === 409 && err.code !== null && FINAL_CODES.has(err.code);
}

export interface SignedUploader {
  upload(bucket: string, path: string, token: string, blob: Blob, contentType: string): Promise<void>;
}

/** Supabase signed upload; `upsert` was set when the server minted it. */
export function supabaseSignedUploader(): SignedUploader {
  return {
    async upload(bucket, path, token, blob, contentType) {
      const { error } = await createClient().storage.from(bucket).uploadToSignedUrl(path, token, blob, {
        contentType,
      });
      if (error) throw new Error("upload failed");
    },
  };
}

export interface ServerUploaderOptions {
  sessionId: string;
  /** Latest doctor session token, or null when signed out. */
  getToken: () => string | null;
  /** Test seam. */
  storage?: SignedUploader;
  /** Called once when the server refuses for good, with its code. */
  onRefused?: (code: string | null) => void;
}

export function createServerUploader(opts: ServerUploaderOptions): VoicePieceUploader {
  const storage = opts.storage ?? supabaseSignedUploader();
  const registered = new Set<number>();

  function token(): string {
    const t = opts.getToken();
    if (!t) throw new Error("not signed in");
    return t;
  }

  async function permission(piece: { stretch: number; seq: number; mimeType: string }) {
    try {
      return await requestVoicePieceUpload(opts.sessionId, token(), piece);
    } catch (err) {
      const unknownStretch =
        err instanceof VoiceCaptureApiError && err.status === 409 && err.code === "VOICE_CAPTURE_UNKNOWN_STRETCH";
      if (!unknownStretch || registered.has(piece.stretch)) throw err;
      await startVoiceStretch(opts.sessionId, token(), piece.stretch);
      registered.add(piece.stretch);
      return requestVoicePieceUpload(opts.sessionId, token(), piece);
    }
  }

  return async (piece) => {
    const ref = { stretch: piece.stretch, seq: piece.seq, mimeType: piece.mimeType };
    try {
      // A new run is registered only when the server says it does not know
      // it, so a leftover piece sent after the consult ended (stretch already
      // known) is not blocked by /start refusing a consult that is over.
      const perm = await permission(ref);
      await storage.upload(perm.bucket, perm.path, perm.token, piece.blob, piece.mimeType);
      await confirmVoicePiece(opts.sessionId, token(), ref);
      return { outcome: "confirmed" };
    } catch (err) {
      if (isPausedPiece(err)) return { outcome: "confirmed" };
      if (isFinal(err)) {
        opts.onRefused?.(err instanceof VoiceCaptureApiError ? err.code : null);
        return { outcome: "refused" };
      }
      throw err;
    }
  };
}
