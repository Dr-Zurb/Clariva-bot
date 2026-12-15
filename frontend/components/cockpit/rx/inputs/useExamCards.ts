"use client";

/**
 * The exam cards on this doctor's page. A change shows at once, is saved to the
 * account, and says so when the save fails.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useRxForm } from "@/components/cockpit/rx/RxFormContext";
import { clearDoctorSettingsSharedCache } from "@/lib/api/doctor-settings-shared";
import {
  keptExamCards,
  saveExamCards,
  type ExamCardSettings,
} from "@/lib/cockpit/exam-cards-page";

/** Same wait as the Rx pad's layout autosave, so quick changes save once. */
const SAVE_WAIT_MS = 400;

/** The cards that are on the page for every visit, in the doctor's order. */
export function useKeptExamCards(): readonly string[] {
  const settings = usePrescriptionFormShell()?.examCardSettings ?? null;
  return useMemo(() => keptExamCards(settings), [settings]);
}

export interface ExamCards {
  kept: readonly string[];
  specialty: string | null;
  /** Replaces the doctor's list. Empty goes back to the starting cards. */
  save: (cards: string[]) => void;
  saveFailed: boolean;
  retrySave: () => void;
}

export function useExamCards(): ExamCards {
  const { token } = useRxForm();
  const shell = usePrescriptionFormShell();
  // Read once with the other page settings. Without a shell they last the visit.
  const [local, setLocal] = useState<ExamCardSettings | null>(null);
  const setInShell = shell?.setExamCardSettings;
  const settings = setInShell ? (shell?.examCardSettings ?? null) : local;
  const setSettings = setInShell ?? setLocal;
  const [saveFailed, setSaveFailed] = useState(false);

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const latestRef = useRef<string[]>([]);
  const timerRef = useRef<number | null>(null);
  const saveSeqRef = useRef(0);

  const saveNow = useCallback(async () => {
    timerRef.current = null;
    const seq = ++saveSeqRef.current;
    try {
      await saveExamCards(tokenRef.current, latestRef.current);
      clearDoctorSettingsSharedCache();
      if (seq === saveSeqRef.current) setSaveFailed(false);
    } catch {
      if (seq === saveSeqRef.current) setSaveFailed(true);
    }
  }, []);

  const save = useCallback(
    (cards: string[]) => {
      latestRef.current = cards;
      setSettings((previous) => ({ saved: cards, specialty: previous?.specialty ?? null }));
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => void saveNow(), SAVE_WAIT_MS);
    },
    [saveNow, setSettings],
  );

  // Leaving the visit with a change still waiting: save it now.
  useEffect(
    () => () => {
      if (timerRef.current === null) return;
      window.clearTimeout(timerRef.current);
      void saveNow();
    },
    [saveNow],
  );

  const kept = useMemo(() => keptExamCards(settings), [settings]);
  const retrySave = useCallback(() => void saveNow(), [saveNow]);
  return { kept, specialty: settings?.specialty ?? null, save, saveFailed, retrySave };
}
