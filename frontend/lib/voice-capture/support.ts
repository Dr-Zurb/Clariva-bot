/**
 * Which browsers may record a consult (BR-13, BR-14).
 *
 * Computers first: Chrome and Edge on a desktop OS. Phones and tablets,
 * Safari, and Firefox report "not supported" until bvr-03 shows they pass
 * every step. The check runs before anything tries to record.
 */

import { VOICE_CAPTURE_FORMATS } from "./config";
import type { VoiceRecorderReason } from "./types";

export interface VoiceCaptureSupport {
  supported: boolean;
  reason: Extract<VoiceRecorderReason, "browser_not_supported" | "insecure_context"> | null;
  /** The MIME type to ask the recorder for, when supported. */
  requestMimeType: string | null;
  /** The bare MIME type sent to the server, when supported. */
  bareMimeType: string | null;
}

export interface SupportEnv {
  userAgent: string;
  /** `navigator.userAgentData.mobile` where the browser has it. */
  uaMobile?: boolean;
  isSecureContext: boolean;
  hasMediaRecorder: boolean;
  hasAudioContext: boolean;
  hasIndexedDb: boolean;
  isTypeSupported: (type: string) => boolean;
}

const NOT_SUPPORTED: VoiceCaptureSupport = {
  supported: false,
  reason: "browser_not_supported",
  requestMimeType: null,
  bareMimeType: null,
};

/** Desktop Chrome or Edge. Chromium forks that brand themselves differently are not claimed. */
export function isDesktopChromeOrEdge(userAgent: string, uaMobile?: boolean): boolean {
  if (uaMobile === true) return false;
  const ua = userAgent;
  if (/Android|iPhone|iPad|iPod|Mobile|CriOS|EdgiOS|FxiOS/i.test(ua)) return false;
  if (!/Windows NT|Macintosh|Mac OS X|CrOS|Linux x86_64|X11/i.test(ua)) return false;
  // Opera, Samsung, Yandex, Brave-with-token and similar are not in the trial.
  if (/OPR\/|SamsungBrowser|YaBrowser|Vivaldi|Firefox\//i.test(ua)) return false;
  const isEdge = /Edg\/\d+/.test(ua);
  const isChrome = /Chrome\/\d+/.test(ua) && !/Chromium\//.test(ua);
  return isEdge || isChrome;
}

export function detectVoiceCaptureSupport(env: SupportEnv): VoiceCaptureSupport {
  if (!env.isSecureContext) {
    return { ...NOT_SUPPORTED, reason: "insecure_context" };
  }
  if (!env.hasMediaRecorder || !env.hasAudioContext || !env.hasIndexedDb) {
    return NOT_SUPPORTED;
  }
  if (!isDesktopChromeOrEdge(env.userAgent, env.uaMobile)) {
    return NOT_SUPPORTED;
  }
  for (const format of VOICE_CAPTURE_FORMATS) {
    let ok = false;
    try {
      ok = env.isTypeSupported(format.request);
    } catch {
      ok = false;
    }
    if (ok) {
      return {
        supported: true,
        reason: null,
        requestMimeType: format.request,
        bareMimeType: format.bare,
      };
    }
  }
  return NOT_SUPPORTED;
}

/** Reads the real browser. Safe to call during SSR (reports not supported). */
export function readSupportEnv(): SupportEnv {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      userAgent: "",
      isSecureContext: false,
      hasMediaRecorder: false,
      hasAudioContext: false,
      hasIndexedDb: false,
      isTypeSupported: () => false,
    };
  }
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const MR = (window as unknown as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  return {
    userAgent: nav.userAgent ?? "",
    uaMobile: nav.userAgentData?.mobile,
    isSecureContext: window.isSecureContext === true,
    hasMediaRecorder: typeof MR === "function",
    hasAudioContext:
      typeof (window as unknown as { AudioContext?: unknown }).AudioContext === "function",
    hasIndexedDb: typeof (window as unknown as { indexedDB?: unknown }).indexedDB !== "undefined",
    isTypeSupported: (type) =>
      typeof MR === "function" && typeof MR.isTypeSupported === "function"
        ? MR.isTypeSupported(type)
        : false,
  };
}
