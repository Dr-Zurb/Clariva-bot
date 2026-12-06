/**
 * Consult voice capture — shared types (browser-recording bvr-10).
 *
 * The recorder mixes the doctor's microphone with the remote voices of a
 * call, cuts short pieces, keeps each piece on the device until the server
 * confirms it, and reports one state the screen can show. It knows nothing
 * about the call rooms; `bvr-11` wires it in.
 *
 * Privacy: no audio, no session id, and no track id ever goes to the
 * console. Pieces live on the device only until the server confirms them.
 */

/** What the screen shows. */
export type VoiceRecorderStatus =
  | "idle"
  | "recording"
  | "paused"
  | "stopped"
  | "failed"
  | "not_supported";

/** Why the recorder is stopped, failed, or not supported. */
export type VoiceRecorderReason =
  // stopped
  | "stopped_by_caller"
  | "max_length"
  | "server_refused"
  // failed
  | "another_tab"
  | "recorder_error"
  | "audio_error"
  | "storage_error"
  // not supported
  | "browser_not_supported"
  | "insecure_context";

export interface VoiceRecorderState {
  status: VoiceRecorderStatus;
  /** Set for stopped, failed, and not_supported. */
  reason: VoiceRecorderReason | null;
  /** Recorded time so far, pauses excluded. */
  recordedMs: number;
  /** Pieces cut and not yet confirmed by the server. */
  piecesWaiting: number;
}

/** One piece of audio on its way to the server. */
export interface VoicePiece {
  /** `${sessionId}|${stretch}|${seq}` — ids and numbers only. */
  key: string;
  sessionId: string;
  /** One recorder run. A reload starts a new stretch (BC-5). Epoch ms of the run's start. */
  stretch: number;
  /** Order inside the stretch, from 0. */
  seq: number;
  /** Bare MIME type, no `;codecs=` (bvr-08 bucket rule). */
  mimeType: string;
  blob: Blob;
  /** Epoch ms when the piece was cut. Used to drop very old leftovers. */
  cutAt: number;
}

/**
 * What the uploader says about one piece.
 *  - confirmed: the server has it; the piece is removed from the device.
 *  - refused:   the server will never take it (for example the patient
 *               withdrew, or the capture is closed). The piece is removed
 *               and the recorder stops with `server_refused`.
 * A thrown error or a rejected promise means "try again later".
 */
export type VoicePieceUploadResult = { outcome: "confirmed" } | { outcome: "refused" };

/**
 * Sends one piece. `bvr-11` passes the real one, built on the refreshing
 * token helper (`authorizedFetch`); here a stand-in is used.
 */
export type VoicePieceUploader = (piece: VoicePiece) => Promise<VoicePieceUploadResult>;

/** A voice going into the mix. */
export interface VoiceTrackInput {
  /** Caller's id for the track, used only to add, mute, and remove it. */
  id: string;
  track: MediaStreamTrack;
}
