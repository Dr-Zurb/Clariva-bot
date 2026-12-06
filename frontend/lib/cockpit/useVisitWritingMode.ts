"use client";

/**
 * prescribe-pad (pad-05): the doctor's visit-writing mode on the visit screen.
 *
 * - Read once from the doctor's account (`doctor_settings.visit_writing_mode`).
 * - `mode` is `null` until known, so the screen draws neither mode (PT-6).
 * - If the account cannot be read: the last mode seen in this browser, else
 *   SOAP (PT-6). The cached value is the mode only — no patient data.
 * - Switching applies at once, then saves to the account. A failed save keeps
 *   the chosen mode on screen and sets `saveFailed` (pad-05 4.4).
 * - The new mode renders as a React transition: swapping the whole tab set is
 *   a heavy render, and the click must not wait for it (the switch shows the
 *   choice on its own first). Found 6 Dec 2026: the switch froze ~150 ms.
 */

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { patchDoctorSettings } from "@/lib/api";
import {
  clearDoctorSettingsSharedCache,
  getDoctorSettingsShared,
  peekDoctorSettingsShared,
} from "@/lib/api/doctor-settings-shared";
import { trackVisitWritingModeSwitched } from "@/lib/patient-profile/telemetry";
import type { VisitWritingMode } from "@/types/doctor-settings";

export const VISIT_WRITING_MODE_CACHE_KEY = "axolem/visit-writing-mode";

function isVisitWritingMode(value: unknown): value is VisitWritingMode {
  return value === "soap" || value === "prescribe";
}

export function readCachedVisitWritingMode(): VisitWritingMode | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(VISIT_WRITING_MODE_CACHE_KEY);
    return isVisitWritingMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeCachedVisitWritingMode(mode: VisitWritingMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VISIT_WRITING_MODE_CACHE_KEY, mode);
  } catch {
    // quota exceeded or private browsing — the account still holds the mode
  }
}

/** The mode in a settings payload; a missing field is SOAP (the default). */
function modeFromSettings(settings: { visit_writing_mode?: unknown }): VisitWritingMode {
  return isVisitWritingMode(settings.visit_writing_mode)
    ? settings.visit_writing_mode
    : "soap";
}

/**
 * PT-7: commit text in a field the doctor has not left yet. Fields that save
 * on blur do so before the tabs swap; the form state lives above the tabs.
 */
function blurActiveField(): void {
  if (typeof document === "undefined") return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body) {
    active.blur();
  }
}

export interface VisitWritingModeState {
  /** `null` until the mode is known (PT-6). */
  mode: VisitWritingMode | null;
  setMode: (next: VisitWritingMode) => void;
  /** True while the last switch is being saved to the account. */
  saving: boolean;
  /** True when the last switch could not be saved; the screen keeps it. */
  saveFailed: boolean;
  /** Save the current mode again after a failed save. */
  retrySave: () => void;
}

export function useVisitWritingMode(
  token: string,
  appointmentId: string,
): VisitWritingModeState {
  const [mode, setModeState] = useState<VisitWritingMode | null>(() => {
    const peek = peekDoctorSettingsShared(token);
    return peek ? modeFromSettings(peek.data.settings) : null;
  });
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const saveSeqRef = useRef(0);
  const switchedRef = useRef(false);
  // The last mode asked for. While a switch is still rendering, `mode` is
  // the old one; comparing with it would drop a quick switch back.
  const requestedRef = useRef<VisitWritingMode | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getDoctorSettingsShared(token)
      .then((res) => {
        if (cancelled || switchedRef.current) return;
        const next = modeFromSettings(res.data.settings);
        writeCachedVisitWritingMode(next);
        setModeState(next);
      })
      .catch(() => {
        if (cancelled || switchedRef.current) return;
        setModeState((current) => current ?? readCachedVisitWritingMode() ?? "soap");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const save = useCallback(
    (next: VisitWritingMode) => {
      const seq = ++saveSeqRef.current;
      setSaving(true);
      setSaveFailed(false);
      void patchDoctorSettings(token, { visit_writing_mode: next })
        .then(() => {
          clearDoctorSettingsSharedCache();
          if (seq !== saveSeqRef.current) return;
          setSaving(false);
        })
        .catch(() => {
          if (seq !== saveSeqRef.current) return;
          setSaving(false);
          setSaveFailed(true);
        });
    },
    [token],
  );

  const setMode = useCallback(
    (next: VisitWritingMode) => {
      if (next === (requestedRef.current ?? mode)) return;
      requestedRef.current = next;
      blurActiveField();
      switchedRef.current = true;
      writeCachedVisitWritingMode(next);
      trackVisitWritingModeSwitched({ appointmentId, mode: next });
      startTransition(() => {
        setModeState(next);
        save(next);
      });
    },
    [appointmentId, mode, save],
  );

  const retrySave = useCallback(() => {
    const current = requestedRef.current ?? mode;
    if (current) save(current);
  }, [mode, save]);

  return { mode, setMode, saving, saveFailed, retrySave };
}
