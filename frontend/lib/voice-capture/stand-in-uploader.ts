/**
 * Stand-in uploader (bvr-10 §3.1).
 *
 * Confirms every piece without sending it anywhere, and keeps only the
 * count and size. `bvr-11` replaces it with the real uploader, which asks
 * the server (bvr-09) for a signed upload URL per piece through the
 * refreshing token helper.
 *
 * Never wire this into a real consult: it discards audio.
 */

import type { VoicePieceUploader } from "./types";

export interface StandInUploader {
  upload: VoicePieceUploader;
  readonly confirmed: number;
  readonly bytes: number;
}

export function createStandInUploader(): StandInUploader {
  let confirmed = 0;
  let bytes = 0;
  return {
    upload: async (piece) => {
      confirmed += 1;
      bytes += piece.blob.size;
      return { outcome: "confirmed" };
    },
    get confirmed() {
      return confirmed;
    },
    get bytes() {
      return bytes;
    },
  };
}
