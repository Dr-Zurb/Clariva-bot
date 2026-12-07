"use client";

/**
 * useConsultVoiceCapture — the voice recorder beside a call room, on the
 * doctor's side only (browser-recording bvr-11 §1).
 *
 * Shared by the video and voice rooms. It reads everything from the Twilio
 * `Room` the room already holds, so the rooms only pass it in:
 *  - the doctor's microphone: the local participant's published audio;
 *  - every remote voice (patient, guest), as they come and go.
 *
 * It starts when the doctor is connected, the server says browser mode, the
 * browser can record, and the patient said yes (BC-13). It stops when the
 * call ends any way (the room goes away or disconnects), when the patient
 * withdraws, and on unmount; sending carries on in the background after
 * that (`useVoiceRecorder`). A rejoin reloads the page, and the recorder's
 * reload recovery sends what was left (BC-5).
 *
 * A pause (bvr-12) ends the run; the resume starts a new run, so each
 * stretch on the server is one unpaused stretch of the consult. Pieces cut
 * in the few seconds before the pause reached this browser are refused by
 * the server and dropped (`VOICE_CAPTURE_PAUSED`).
 *
 * A recorder fault never reaches the call: nothing here touches the room's
 * tracks, elements, or connection. It only reads `mediaStreamTrack`s.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Room } from "twilio-video";

import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import {
  fetchDoctorVoiceCapture,
  type DoctorVoiceCaptureView,
} from "@/lib/voice-capture/client";
import { createServerUploader } from "@/lib/voice-capture/server-uploader";
import type { VoiceRecorderState, VoiceTrackInput } from "@/lib/voice-capture/types";

/** The doctor's view of the patient's answer refreshes this often (§3.8). */
export const DOCTOR_VIEW_POLL_MS = 10_000;
/** Safety net for track changes the room's events do not report. */
export const TRACK_RESYNC_MS = 2_000;
/** Pieces waiting on the device before the mark says they are not reaching the server. */
export const WAITING_PIECES_ALERT = 3;

export type DoctorVoiceMarkKind =
  | "hidden"
  | "checking"
  | "no_answer"
  | "declined"
  | "withdrawn"
  | "not_supported"
  | "starting"
  | "saving"
  | "paused"
  | "not_saving";

export type DoctorVoiceNotSavingReason =
  | "another_tab"
  | "max_length"
  | "server_refused"
  | "failed"
  | "not_reaching_server"
  | "call_ended";

export interface DoctorVoiceMark {
  kind: DoctorVoiceMarkKind;
  reason: DoctorVoiceNotSavingReason | null;
  recordedMs: number;
}

/** Every live audio track in the room, keyed by the browser track id. */
export function collectRoomVoices(room: Room): VoiceTrackInput[] {
  const out = new Map<string, MediaStreamTrack>();
  const add = (track: MediaStreamTrack | undefined | null) => {
    if (track && track.kind === "audio" && track.readyState !== "ended") out.set(track.id, track);
  };
  room.localParticipant.audioTracks.forEach((pub) => add(pub.track?.mediaStreamTrack));
  room.participants.forEach((participant) => {
    participant.audioTracks.forEach((pub) => {
      if (pub.isSubscribed) add(pub.track?.mediaStreamTrack);
    });
  });
  return Array.from(out.entries()).map(([id, track]) => ({ id, track }));
}

export function deriveDoctorVoiceMark(input: {
  view: DoctorVoiceCaptureView | null;
  viewLoaded: boolean;
  state: VoiceRecorderState;
  connected: boolean;
  refusedCode: string | null;
  /** The consult's recording is paused (bvr-12). */
  paused?: boolean;
}): DoctorVoiceMark {
  const { view, viewLoaded, state, connected, refusedCode, paused = false } = input;
  const recordedMs = state.recordedMs;
  const mark = (kind: DoctorVoiceMarkKind, reason: DoctorVoiceNotSavingReason | null = null): DoctorVoiceMark => ({
    kind,
    reason,
    recordedMs,
  });

  if (!viewLoaded) return mark("checking");
  if (!view || view.recordingMode !== "browser") return mark("hidden");
  if (view.answer === "withdrawn" || refusedCode === "VOICE_CAPTURE_WITHDRAWN") return mark("withdrawn");
  if (view.answer === "no") return mark("declined");
  if (view.answer === null) return mark("no_answer");
  if (state.status === "not_supported") return mark("not_supported");
  if (paused && connected && state.status !== "failed") return mark("paused");

  switch (state.status) {
    case "recording":
      return state.piecesWaiting >= WAITING_PIECES_ALERT ? mark("not_saving", "not_reaching_server") : mark("saving");
    case "paused":
      return mark("paused");
    case "failed":
      return mark("not_saving", state.reason === "another_tab" ? "another_tab" : "failed");
    case "stopped":
      if (state.reason === "max_length") return mark("not_saving", "max_length");
      if (state.reason === "server_refused") return mark("not_saving", "server_refused");
      return mark("not_saving", "call_ended");
    case "idle":
    default:
      return connected ? mark("starting") : mark("not_saving", "call_ended");
  }
}

export interface UseConsultVoiceCaptureArgs {
  /** True on the doctor's side only. The patient's and guest's browsers never record (§1.2). */
  enabled: boolean;
  sessionId: string | null | undefined;
  /** The doctor's refreshing session token (`recordingToken`), never the Twilio token (§1.7). */
  token: string | null | undefined;
  room: Room | null;
  connected: boolean;
  /** The consult's recording is paused by the doctor or patient (bvr-12). */
  paused?: boolean;
  /** Test seams. */
  pollMs?: number;
  resyncMs?: number;
  recorderOverrides?: Parameters<typeof useVoiceRecorder>[0]["overrides"];
  uploader?: Parameters<typeof useVoiceRecorder>[0]["uploader"];
}

export interface ConsultVoiceCapture {
  mark: DoctorVoiceMark;
  view: DoctorVoiceCaptureView | null;
  state: VoiceRecorderState;
}

export function useConsultVoiceCapture({
  enabled,
  sessionId,
  token,
  room,
  connected,
  paused = false,
  pollMs = DOCTOR_VIEW_POLL_MS,
  resyncMs = TRACK_RESYNC_MS,
  recorderOverrides,
  uploader: uploaderOverride,
}: UseConsultVoiceCaptureArgs): ConsultVoiceCapture {
  const sid = enabled && sessionId ? sessionId : null;
  const tokenRef = useRef(token ?? null);
  tokenRef.current = token ?? null;

  const [view, setView] = useState<DoctorVoiceCaptureView | null>(null);
  const [viewLoaded, setViewLoaded] = useState(false);
  const [refusedCode, setRefusedCode] = useState<string | null>(null);

  // ── The server's view: mode, the patient's answer, the length cap ──────
  const refresh = useCallback(async (): Promise<void> => {
    const t = tokenRef.current;
    if (!sid || !t) return;
    try {
      setView(await fetchDoctorVoiceCapture(sid, t));
    } catch {
      // Keep the last view. Recording never blocks the call (BR-13).
    } finally {
      setViewLoaded(true);
    }
  }, [sid]);

  useEffect(() => {
    if (!sid) {
      setView(null);
      setViewLoaded(!enabled);
      return;
    }
    void refresh();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, pollMs);
    return () => window.clearInterval(id);
  }, [sid, enabled, pollMs, refresh]);

  // ── The recorder, only in browser mode ─────────────────────────────────
  const browserMode = view?.recordingMode === "browser";
  const uploader = useMemo(
    () =>
      uploaderOverride ??
      (sid
        ? createServerUploader({
            sessionId: sid,
            getToken: () => tokenRef.current,
            onRefused: (code) => setRefusedCode(code),
          })
        : async () => {
            throw new Error("no consult");
          }),
    [sid, uploaderOverride],
  );
  const { state, recorder } = useVoiceRecorder({
    sessionId: browserMode ? sid : null,
    uploader,
    maxDurationMs: view ? view.maxSeconds * 1000 : undefined,
    overrides: recorderOverrides,
  });

  const allowed = view?.answer === "yes" && refusedCode !== "VOICE_CAPTURE_WITHDRAWN";
  const live = Boolean(room) && connected;

  // True while the run is stopped only because of a pause, so the resume
  // may start a new run. Any other stop (call ended, withdrawal) is final.
  const stoppedForPause = useRef(false);

  // Start once everything holds (§1.1), or again after a resume (bvr-12).
  useEffect(() => {
    if (!recorder || !room || !live || !allowed || paused) return;
    const fresh = state.status === "idle";
    const afterPause =
      state.status === "stopped" && state.reason === "stopped_by_caller" && stoppedForPause.current;
    if (!fresh && !afterPause) return;
    stoppedForPause.current = false;
    void recorder.start(collectRoomVoices(room)).catch(() => undefined);
  }, [recorder, room, live, allowed, paused, state.status, state.reason]);

  // Stop on any end of the call, a withdrawal (§1.4, §3.5), or a pause.
  useEffect(() => {
    if (!recorder) return;
    const running = state.status === "recording" || state.status === "paused";
    if (!running) return;
    if (!live || !allowed) {
      stoppedForPause.current = false;
      void recorder.stop().catch(() => undefined);
    } else if (paused) {
      stoppedForPause.current = true;
      void recorder.stop().catch(() => undefined);
    }
  }, [recorder, live, allowed, paused, state.status]);

  // Follow voices as they come and go (§1.3).
  const running = state.status === "recording" || state.status === "paused";
  useEffect(() => {
    if (!recorder || !room || !running) return;
    const inMix = new Set(collectRoomVoices(room).map((v) => v.id));
    const resync = () => {
      const now = collectRoomVoices(room);
      const ids = new Set(now.map((v) => v.id));
      inMix.forEach((id) => {
        if (!ids.has(id)) {
          recorder.removeTrack(id);
          inMix.delete(id);
        }
      });
      now.forEach((v) => {
        if (!inMix.has(v.id)) {
          recorder.addTrack(v);
          inMix.add(v.id);
        }
      });
    };
    room.on("trackSubscribed", resync);
    room.on("trackUnsubscribed", resync);
    room.on("participantDisconnected", resync);
    room.on("trackStarted", resync);
    room.localParticipant.on("trackPublished", resync);
    room.localParticipant.on("trackStopped", resync);
    const id = window.setInterval(resync, resyncMs);
    return () => {
      window.clearInterval(id);
      room.off("trackSubscribed", resync);
      room.off("trackUnsubscribed", resync);
      room.off("participantDisconnected", resync);
      room.off("trackStarted", resync);
      room.localParticipant.off("trackPublished", resync);
      room.localParticipant.off("trackStopped", resync);
    };
  }, [recorder, room, running, resyncMs]);

  const mark = deriveDoctorVoiceMark({
    view,
    viewLoaded: viewLoaded || !enabled,
    state,
    connected: live,
    refusedCode,
    paused,
  });
  return { mark: enabled ? mark : { kind: "hidden", reason: null, recordedMs: 0 }, view, state };
}
