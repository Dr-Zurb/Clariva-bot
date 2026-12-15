"use client";

/**
 * The guest's notice (browser-recording bvr-11 §3.6, BR-17).
 *
 * Shown above the guest's join button when recording is in browser mode.
 * Joining is the guest's yes, so there are no buttons here.
 */

import { useState } from "react";

import type { RecordingMode } from "@/lib/api";
import { VOICE_GUEST_NOTICE, type VoiceNoticeLang } from "@/lib/voice-capture/copy";

export function VoiceGuestNotice({ recordingMode }: { recordingMode: RecordingMode | null | undefined }): JSX.Element | null {
  const [lang, setLang] = useState<VoiceNoticeLang>("en");
  if (recordingMode !== "browser") return null;
  return (
    <div className="mt-3 rounded-md border border-gray-200 bg-gray-50 p-3" data-testid="voice-guest-notice">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-gray-800" lang={lang}>
          {VOICE_GUEST_NOTICE[lang]}
        </p>
        <label className="shrink-0 text-xs text-gray-600">
          <span className="sr-only">Language</span>
          <select
            className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-xs text-gray-900"
            value={lang}
            onChange={(event) => setLang(event.target.value as VoiceNoticeLang)}
            aria-label="Language"
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
        </label>
      </div>
    </div>
  );
}
