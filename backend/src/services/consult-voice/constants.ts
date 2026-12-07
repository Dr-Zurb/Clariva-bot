/**
 * Consult voice capture — fixed values (browser-recording bvr-09).
 *
 * The piece length and the MIME list match the browser recorder (bvr-10)
 * and the bucket (296). They are provisional until bvr-03 reports.
 */

/** Seconds of audio in one piece. Matches VOICE_CAPTURE_PIECE_MS in the frontend. */
export const VOICE_PIECE_SECONDS = 5;

/**
 * Largest piece the server keeps. At ~32 kbps a 5-second piece is ~20 KB;
 * 1 MB leaves room for a browser that ignores the bitrate. Larger pieces
 * are deleted and refused at confirm (signed uploads cannot cap size).
 */
export const VOICE_PIECE_MAX_BYTES = 1024 * 1024;

/** Bare MIME types the recorder may send, and the file extension stored. */
export const VOICE_PIECE_MIME_EXT: Readonly<Record<string, string>> = {
  'audio/webm': 'webm',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
};

/** The joined file: AAC in MP4, plays in Chrome, Edge and Safari. */
export const VOICE_FILE_NAME = 'voice.m4a';
export const VOICE_FILE_MIME = 'audio/mp4';

/**
 * After the consult ends, pieces still in flight may be sent and
 * confirmed for this long. The finish job waits the same time before it
 * joins a capture nobody finished (bvr-09 §4.2).
 */
export const VOICE_LATE_PIECE_GRACE_MS = 2 * 60 * 1000;

/** The keep choice locks this long after the consult ends (BR-5, BC-8). */
export const VOICE_CHOICE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * A gap shorter than this between stretches is timing jitter, not a gap.
 * Missing pieces inside a stretch always count.
 */
export const VOICE_GAP_MIN_SECONDS = 2;

/**
 * bvr-11 §2.2: voice counts as "being saved" while the capture is open and
 * a piece arrived within this window. Pieces are 5 s; the window allows for
 * a slow upload or two. Past it, both sides are told voice is not being
 * saved (BR-13), whatever the doctor's browser thinks.
 */
export const VOICE_SAVING_FRESH_MS = 20_000;

/**
 * Version of the waiting-room question and notice. bvr-02 gives the
 * final wording; bump this date when that wording ships. The server
 * accepts an answer only against the current version.
 */
export const CONSULT_VOICE_NOTICE_VERSION = '2026-12-06';

/** Finish job batch size per tick. */
export const VOICE_FINISH_BATCH = 10;

/** Ledger `action_by` for system rows (064 convention). */
export const SYSTEM_ACTOR = '00000000-0000-0000-0000-000000000000';

// ---------------------------------------------------------------------------
// bvr-14: the clean-up job
// ---------------------------------------------------------------------------

/** Captures locked, and captures deleted, per run of the clean-up job. */
export const VOICE_CLEANUP_BATCH = 50;

/**
 * BC-10: a not-kept file still held this long after the consult ended is
 * an error. The choice window is 24 hours; two more allow for one or two
 * missed hourly runs.
 */
export const VOICE_DELETION_OVERDUE_AFTER_END_MS = 26 * 60 * 60 * 1000;

/**
 * The piece sweep looks at consults that ended within this window. A late
 * piece can land up to about two hours after the end (a signed upload
 * lasts two hours), so a week of hourly runs covers it many times over.
 * Pieces in a folder with no capture record are swept whatever their age.
 */
export const VOICE_ORPHAN_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

/** Most consults the piece sweep examines per run. */
export const VOICE_ORPHAN_BATCH = 200;
