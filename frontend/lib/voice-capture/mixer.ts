/**
 * Voice mixer (bvr-10 §1).
 *
 * Takes the voice TRACKS themselves and mixes them into one stream for the
 * recorder. It never touches the remote audio element or its volume boost
 * (`lib/audio/gain-node.ts` wraps that element once; a second wrap breaks
 * playback). Nothing here is connected to the speakers, so what anyone
 * hears is unchanged.
 *
 * Each voice has its own gain node, so a voice can be silenced in the mix
 * (BC-12) even if the call's own mute leaves the track live.
 */

import type { VoiceTrackInput } from "./types";

interface MixInput {
  source: MediaStreamAudioSourceNode;
  gain: GainNode;
}

export interface VoiceMixer {
  /** The mixed stream the recorder reads. */
  readonly stream: MediaStream;
  /** Adds a voice. Adding the same id again replaces the old track. */
  addTrack(input: VoiceTrackInput): void;
  removeTrack(id: string): void;
  /** Silences or restores one voice in the recording only. */
  setMuted(id: string, muted: boolean): void;
  /** Number of voices in the mix. */
  readonly size: number;
  resume(): Promise<void>;
  close(): Promise<void>;
}

export type AudioContextFactory = () => AudioContext;

const defaultContextFactory: AudioContextFactory = () => new AudioContext();

export function createVoiceMixer(
  contextFactory: AudioContextFactory = defaultContextFactory,
): VoiceMixer {
  const ctx = contextFactory();
  const destination = ctx.createMediaStreamDestination();
  const inputs = new Map<string, MixInput>();
  const muted = new Set<string>();
  let closed = false;

  function disconnect(input: MixInput): void {
    try {
      input.source.disconnect();
    } catch {
      /* already disconnected */
    }
    try {
      input.gain.disconnect();
    } catch {
      /* already disconnected */
    }
  }

  return {
    get stream() {
      return destination.stream;
    },
    get size() {
      return inputs.size;
    },
    addTrack({ id, track }) {
      if (closed || track.kind !== "audio") return;
      const existing = inputs.get(id);
      if (existing) {
        disconnect(existing);
        inputs.delete(id);
      }
      const source = ctx.createMediaStreamSource(new MediaStream([track]));
      const gain = ctx.createGain();
      gain.gain.value = muted.has(id) ? 0 : 1;
      source.connect(gain);
      gain.connect(destination);
      inputs.set(id, { source, gain });
    },
    removeTrack(id) {
      const input = inputs.get(id);
      if (!input) return;
      disconnect(input);
      inputs.delete(id);
    },
    setMuted(id, isMuted) {
      if (isMuted) muted.add(id);
      else muted.delete(id);
      const input = inputs.get(id);
      if (input) input.gain.gain.value = isMuted ? 0 : 1;
    },
    async resume() {
      if (closed) return;
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          /* the recorder reports failure if no audio flows */
        }
      }
    },
    async close() {
      if (closed) return;
      closed = true;
      inputs.forEach((input) => disconnect(input));
      inputs.clear();
      try {
        await ctx.close();
      } catch {
        /* already closed */
      }
    },
  };
}
