"use client";

/**
 * Cockpit-level Rx commit controller (cv3l-05 follow-up).
 *
 * Owns send + preview + pre-send modals at the shell root so footer actions
 * survive Plan-tab removal. Reads shared draft state from RxFormProvider.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import {
  buildRxPayload,
  rxFormFieldsFromPrescription,
  useRxForm,
  type RxSavedCopy,
} from "@/components/cockpit/rx/RxFormContext";
import { useRxSafety } from "@/components/cockpit/rx/RxSafetyContext";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useRegisterRxFormActions } from "@/components/cockpit/rx/RxFormActionsContext";
import {
  sendPrescriptionToPatient,
  fetchPrescriptionPdf,
  reissuePrescription,
} from "@/lib/api";
import { discardPendingChartChanges } from "@/lib/cockpit/chart-change-store";
import {
  needsReissue,
  sourceWasPrinted,
  sourceWasSent,
  type RxReviseLeaveAction,
} from "@/components/cockpit/rx/rxRevise";
import type { RevisionReason } from "@/types/prescription";
import {
  doctorSettingsQueryOptions,
  patientAllergiesQueryOptions,
} from "@/lib/query/options";
import type { PatientRxViewModel } from "@/components/ehr/patient-rx-view-model";
import { sanitizeCustomSubsectionsForOutput } from "@/lib/cockpit/custom-subsections";
import { resolveFollowUpForOutput } from "@/lib/cockpit/follow-up-format";
import {
  formatAllergiesForOutput,
  formatSocialHistoryForOutput,
  formatVitalsForOutput,
} from "@/lib/cockpit/rx-output-format";
import { usePatientAllergiesQuery } from "@/hooks/queries/usePatientAllergiesQuery";
import { givenHandoutsPrintKey } from "@/hooks/queries/useHandoutQueries";
import { useGuidesOnPaper } from "@/components/cockpit/rx/useGuidesOnPaper";
import type { GuidesOnPaperProps } from "@/components/cockpit/rx/GuidesOnPaper";
import { fetchHandoutsPdf, fetchPrescriptionHandouts } from "@/lib/api/handouts";
import { queryKeys } from "@/lib/query/keys";
import { readAlsoPrintPreference } from "@/lib/cockpit/rx-also-print";
import {
  addRxNotSent,
  clearRxNotSent,
  replaceRxNotSentSlip,
} from "@/lib/cockpit/rx-not-sent";
import {
  computePreSendWarnings,
  focusTargetFor,
  warningKindsForTelemetry,
  type PreSendWarning,
  type PreSendWarningKind,
  type PreSendFocusTarget,
} from "@/lib/ehr/pre-send-warnings";
import { emitPreSendOutcome } from "@/lib/ehr/telemetry";
import type { InteractionRow } from "@/lib/api/drug-interactions";
import {
  canSendPrescription,
  type CockpitState,
} from "@/lib/patient-profile/state";
import { formatDate } from "@/lib/format-date";
import type { PatientSex } from "@/types/appointment";
import {
  beginPrintAdvanceHold,
  endPrintAdvanceHold,
} from "@/lib/cockpit/rx-print-advance";

/** Identity already on the appointment — preview must not invent sample PHI. */
export interface RxPreviewPatientIdentity {
  phone?: string | null;
  ageYears?: number | null;
  sex?: PatientSex | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  mrn?: string | null;
  visitDate?: string | null;
}

function formatPreviewAgeYears(age: number | null | undefined): string | null {
  if (age == null || !Number.isFinite(age)) return null;
  if (age < 1) return "< 1 y";
  return `${age} y`;
}

function pdfBlobForObjectUrl(blob: Blob): Blob {
  return blob.type === "application/pdf"
    ? blob
    : new Blob([blob], { type: "application/pdf" });
}

async function downloadPdfBlob(
  blob: Blob,
  filename = "prescription.pdf"
): Promise<void> {
  const objectUrl = URL.createObjectURL(pdfBlobForObjectUrl(blob));
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadSignedPdf(
  signedUrl: string,
  filename = "prescription.pdf"
): Promise<void> {
  try {
    const res = await fetch(signedUrl);
    if (!res.ok) throw new Error("Could not download prescription PDF");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    const a = document.createElement("a");
    a.href = signedUrl;
    a.download = filename;
    a.rel = "noopener";
    a.target = "_blank";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

/** Fingerprint of named medicines — a warmed PDF must match this list. */
export function rxPdfWarmMedicineKey(
  medicines: Array<{ medicineName: string }>,
): string {
  return medicines
    .map((m) => m.medicineName.trim())
    .filter(Boolean)
    .join("\u0001");
}

const PRINT_MEDICINE_ATTEMPTS = 4;
/** A few ticks in a row make one new file. */
const GUIDE_PICK_SETTLE_MS = 400;
/** After a save, no typing for this long means a file is worth making. */
const READY_COPY_PAUSE_MS = 1_500;
/** Older files are made again: the letterhead or the desk's notes may have changed. */
const READY_COPY_MAX_AGE_MS = 5 * 60_000;

interface ReadyFrame {
  /** Null until the file has arrived. */
  iframe: HTMLIFrameElement | null;
  whenReady: Promise<HTMLIFrameElement>;
  dropped: boolean;
}

/** A PDF made before it is asked for, so Print opens the dialog at once. */
interface ReadyCopy {
  /** The save this was made from. A later save makes this copy old. */
  savedCopy: RxSavedCopy;
  /** Everything else on the paper that the doctor can change from this visit. */
  printKey: string;
  madeAt: number;
  blob: Promise<Blob>;
  frame: ReadyFrame | null;
}

function isRxMedicineMismatch(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "PrescriptionMedicinesMismatchError"
  );
}

const PRINT_IFRAME_KEEPALIVE_MS = 120_000;
/** Safari often never fires onload for a PDF iframe — print blind after this. */
const PRINT_BLIND_FALLBACK_MS = 1_200;
const PRINT_POLL_MS = 200;
const PRINT_DEADLINE_MS = 8_000;

function isSafariPrintHost(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /safari/i.test(ua) && !/chrome|chromium|android/i.test(ua);
}

/** Chrome fires afterprint when the preview opens — ignore that first beat. */
const PRINT_CLOSE_GRACE_MS = 800;

function watchPrintMedia(win: Window, done: () => void, stoppers: Array<() => void>): void {
  try {
    const media = win.matchMedia("print");
    let sawPrint = media.matches;
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        sawPrint = true;
        return;
      }
      if (sawPrint) done();
    };
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", onChange);
      stoppers.push(() => media.removeEventListener("change", onChange));
    } else if (typeof media.addListener === "function") {
      media.addListener(onChange);
      stoppers.push(() => media.removeListener(onChange));
    }
  } catch {
    // afterprint / focus still cover this window.
  }
}

function watchPrintDialogClosed(win: Window, onClosed: () => void): void {
  let closed = false;
  const openedAt = Date.now();
  const stoppers: Array<() => void> = [];

  const done = () => {
    if (closed) return;
    closed = true;
    stoppers.forEach((stop) => stop());
    onClosed();
  };

  // print() returns only after the dialog closes on Safari.
  if (isSafariPrintHost()) {
    done();
    return;
  }

  const afterGrace = (): boolean => Date.now() - openedAt >= PRINT_CLOSE_GRACE_MS;

  // Iframe print often never flips matchMedia or afterprint on the frame
  // that called print(). Listen on both windows.
  watchPrintMedia(win, done, stoppers);
  if (win !== window) watchPrintMedia(window, done, stoppers);

  // The first afterprint is the dialog opening. A later one is the close.
  let afterPrintCount = 0;
  const onAfterPrint = () => {
    afterPrintCount += 1;
    if (afterPrintCount >= 2 || afterGrace()) done();
  };
  try {
    win.addEventListener("afterprint", onAfterPrint);
    stoppers.push(() => win.removeEventListener("afterprint", onAfterPrint));
  } catch {
    // iframe window may reject listeners
  }
  window.addEventListener("afterprint", onAfterPrint);
  stoppers.push(() => window.removeEventListener("afterprint", onAfterPrint));

  const onFocus = () => {
    if (afterGrace()) done();
  };
  window.addEventListener("focus", onFocus);
  stoppers.push(() => window.removeEventListener("focus", onFocus));

  // A modal print dialog swallows page input. The first click or key
  // after the grace window means the doctor is back on the cockpit.
  const onInteract = () => {
    if (afterGrace()) done();
  };
  document.addEventListener("pointerdown", onInteract, true);
  document.addEventListener("keydown", onInteract, true);
  stoppers.push(() => {
    document.removeEventListener("pointerdown", onInteract, true);
    document.removeEventListener("keydown", onInteract, true);
  });

  // Focus often returns without a focus event. A blur then a focused
  // document is the dialog closing.
  let sawBlur = false;
  try {
    sawBlur = !document.hasFocus();
  } catch {
    sawBlur = false;
  }
  const focusPoll = window.setInterval(() => {
    let focused = false;
    try {
      focused = document.hasFocus();
    } catch {
      return;
    }
    if (!focused) {
      sawBlur = true;
      return;
    }
    if (sawBlur && afterGrace()) done();
  }, 250);
  stoppers.push(() => window.clearInterval(focusPoll));
}

/** Download the signed PDF into a blob URL the iframe can print same-origin. */
async function fetchPdfObjectUrl(signedUrl: string): Promise<string> {
  const res = await fetch(signedUrl);
  if (!res.ok) throw new Error("Could not load prescription PDF");
  const raw = await res.blob();
  const blob =
    raw.type === "application/pdf"
      ? raw
      : new Blob([raw], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

function mountRxPrintIframe(objectUrl: string): HTMLIFrameElement {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("data-rx-print", "1");
  iframe.title = "Print prescription";
  // Off-screen but non-zero: a 0×0 PDF iframe makes Chrome dismiss the
  // system print dialog as soon as it opens.
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "800px";
  iframe.style.height = "600px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  iframe.src = objectUrl;
  return iframe;
}

/** Old rows get a new id each time they are loaded. Ids are never printed. */
function printedWords(payload: unknown): string {
  return JSON.stringify(payload, (key, value) => (key === "id" ? undefined : value));
}

/** Take away a loaded file that was never printed. */
function discardPrintIframe(iframe: HTMLIFrameElement): void {
  if (iframe.dataset.rxPrintFired === "1") return;
  iframe.remove();
  if (iframe.src.startsWith("blob:")) URL.revokeObjectURL(iframe.src);
}

/** Open the system dialog for an iframe whose PDF has already loaded. */
function printPreparedIframe(
  iframe: HTMLIFrameElement,
  onDialogClosed?: () => void,
): boolean {
  if (iframe.dataset.rxPrintFired === "1") return true;
  const win = iframe.contentWindow;
  if (!win) return false;
  try {
    win.focus();
    win.print();
  } catch {
    return false;
  }
  iframe.dataset.rxPrintFired = "1";
  watchPrintDialogClosed(win, () => onDialogClosed?.());
  window.setTimeout(() => {
    iframe.remove();
    const src = iframe.src;
    if (src.startsWith("blob:")) URL.revokeObjectURL(src);
  }, PRINT_IFRAME_KEEPALIVE_MS);
  return true;
}

/**
 * Load the PDF into a hidden iframe while the doctor is still reading the
 * preview, so Send & finish can call print() without another render.
 */
function preloadRxPrintIframe(objectUrl: string): {
  iframe: HTMLIFrameElement;
  whenReady: Promise<HTMLIFrameElement>;
} {
  const iframe = mountRxPrintIframe(objectUrl);
  const whenReady = new Promise<HTMLIFrameElement>((resolve, reject) => {
    let settled = false;
    const succeed = () => {
      if (settled) return;
      settled = true;
      window.clearInterval(poll);
      window.clearTimeout(cap);
      iframe.dataset.rxPrintReady = "1";
      resolve(iframe);
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      window.clearInterval(poll);
      window.clearTimeout(cap);
      iframe.remove();
      reject(new Error("Could not load prescription PDF"));
    };
    iframe.onload = () => succeed();
    iframe.onerror = () => fail();
    if (isSafariPrintHost()) {
      window.setTimeout(succeed, PRINT_BLIND_FALLBACK_MS);
    }
    const poll = window.setInterval(() => {
      if (iframe.dataset.rxPrintReady === "1") succeed();
    }, PRINT_POLL_MS);
    const cap = window.setTimeout(() => {
      if (!settled) fail();
    }, PRINT_DEADLINE_MS);
  });
  document.body.appendChild(iframe);
  return { iframe, whenReady };
}

function loadIntoFrame(copy: ReadyCopy): ReadyFrame {
  if (copy.frame) return copy.frame;
  const frame: ReadyFrame = {
    iframe: null,
    dropped: false,
    whenReady: copy.blob.then((blob) => {
      if (frame.dropped) throw new Error("Could not load prescription PDF");
      const loading = preloadRxPrintIframe(
        URL.createObjectURL(pdfBlobForObjectUrl(blob)),
      );
      frame.iframe = loading.iframe;
      return loading.whenReady;
    }),
  };
  copy.frame = frame;
  frame.whenReady.catch(() => {
    if (copy.frame === frame) copy.frame = null;
  });
  return frame;
}

/** Opens the dialog before returning when the file has already loaded. */
function printReadyCopy(
  copy: ReadyCopy,
  onDialogClosed?: () => void,
): Promise<void> {
  const frame = loadIntoFrame(copy);
  // The dialog owns this frame now. Another print loads the same file again.
  copy.frame = null;
  const open = (iframe: HTMLIFrameElement) => {
    if (printPreparedIframe(iframe, onDialogClosed)) return;
    discardPrintIframe(iframe);
    throw new Error("Could not open the print dialog");
  };
  if (frame.iframe?.dataset.rxPrintReady !== "1") {
    return frame.whenReady.then(open);
  }
  try {
    open(frame.iframe);
    return Promise.resolve();
  } catch (err) {
    return Promise.reject(err);
  }
}

function printPdfObjectUrl(
  objectUrl: string,
  opts?: { onDialogClosed?: () => void }
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const iframe = mountRxPrintIframe(objectUrl);

    let settled = false;
    let printed = false;
    let loaded = false;
    let cleaned = false;
    let waited = 0;
    let poll: number | null = null;
    let closedNotified = false;

    const notifyDialogClosed = () => {
      if (closedNotified) return;
      closedNotified = true;
      opts?.onDialogClosed?.();
    };

    const stopPolling = () => {
      if (poll !== null) window.clearInterval(poll);
      poll = null;
    };

    const cleanup = (notifyClosed: boolean) => {
      if (cleaned) return;
      cleaned = true;
      stopPolling();
      iframe.remove();
      URL.revokeObjectURL(objectUrl);
      if (notifyClosed) notifyDialogClosed();
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      stopPolling();
      resolve();
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup(false);
      reject(new Error(message));
    };

    const triggerPrint = () => {
      if (printed) return;
      if (!printPreparedIframe(iframe, notifyDialogClosed)) return;
      printed = true;
      window.setTimeout(() => cleanup(true), PRINT_IFRAME_KEEPALIVE_MS);
      succeed();
    };

    iframe.onload = () => {
      loaded = true;
      // Give the PDF viewer one frame to attach. Printing a blank frame
      // opens a preview that Chrome then dismisses when the PDF commits.
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => triggerPrint());
        return;
      }
      triggerPrint();
    };
    iframe.onerror = () => fail("Could not load prescription PDF");
    document.body.appendChild(iframe);
    poll = window.setInterval(() => {
      if (printed || settled) {
        stopPolling();
        return;
      }
      waited += PRINT_POLL_MS;
      if (loaded) triggerPrint();
      else if (isSafariPrintHost() && waited >= PRINT_BLIND_FALLBACK_MS) {
        triggerPrint();
      }
      if (!printed && waited >= PRINT_DEADLINE_MS) {
        fail("Could not open the print dialog");
      }
    }, PRINT_POLL_MS);
  });
}

/** Fetch the signed PDF and open the system print dialog — no extra tab. */
export async function printSignedPdf(signedUrl: string): Promise<void> {
  await printPdfObjectUrl(await fetchPdfObjectUrl(signedUrl));
}

function formatPreviewVisitDate(iso: string | null | undefined): string | null {
  if (!iso?.trim()) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return formatDate(d);
}

export interface UseRxCommitActionsArgs {
  appointmentId: string;
  patientId: string | null;
  patientName?: string | null;
  patientIdentity?: RxPreviewPatientIdentity | null;
  token: string;
  cockpitState: CockpitState;
  /** Fired after send when finishing. Print does not wait for it. */
  onFinish?: () => void | Promise<void>;
  /** Arm next-patient jump after first-time send + finish + print. */
  onArmAdvance?: () => void;
  /** Drop a leftover automove when the doctor edits an ended visit. */
  onParkAdvanceForEdit?: () => void;
  onSent?: (prescriptionId: string) => void | Promise<void>;
  onSuccess?: () => void;
  /** When false, skip context registration (standalone tests). */
  registerActions?: boolean;
}

export interface UseRxCommitActionsResult {
  canSend: boolean;
  saving: boolean;
  previewLoading: boolean;
  finishSending: boolean;
  openPreview: () => void;
  prewarmOnIntent: () => void;
  sendRx: () => void;
  sendAndFinish: () => void;
  sendFinishAndPrint: () => void;
  finishVisit: () => void;
  printPrescription: () => void;
  downloadPrescription: () => void;
  canPrint: boolean;
  canFinish: boolean;
  printBusy: boolean;
  previewOpen: boolean;
  previewVM: PatientRxViewModel | null;
  guidesOnPaper: Omit<GuidesOnPaperProps, "busy">;
  closePreview: () => void;
  preSendWarnings: ReadonlyArray<PreSendWarning> | null;
  onPreSendCancel: () => void;
  onPreSendEdit: () => void;
  onPreSendSendAnyway: () => void;
  commitError: string | null;
  commitSuccess: string | null;
  revisionReasonOpen: boolean;
  revisionReasonBusy: boolean;
  revisionReasonError: string | null;
  onRevisionReasonCancel: () => void;
  onRevisionReasonConfirm: (reason: RevisionReason) => void;
  deliveryPrompt: { resend: boolean; reprint: boolean } | null;
  onDeliveryPromptDismiss: () => void;
  onDeliveryPromptResend: () => void;
  onDeliveryPromptReprint: () => void;
}

export function useRxCommitActions({
  appointmentId,
  patientId,
  patientName,
  patientIdentity,
  token,
  cockpitState,
  onFinish,
  onArmAdvance,
  onParkAdvanceForEdit,
  onSent,
  onSuccess,
  registerActions = true,
}: UseRxCommitActionsArgs): UseRxCommitActionsResult {
  const shell = usePrescriptionFormShell();
  const {
    state: rxState,
    autoSave,
    isDirty,
    buildPayload,
    savedCopyRef,
  } = useRxForm();
  const {
    formAllergyMatches,
    unacceptedDeskAllergies,
    isAcked,
    ddiInteractions,
    medicineInstanceIds: safetyMedicineInstanceIds,
  } = useRxSafety();

  const prescriptionIdRef = shell?.prescriptionIdRef;
  const attachments = shell?.attachments ?? [];
  const entryMode = shell?.entryMode ?? "structured";
  const medicineInstanceIds =
    shell?.medicineInstanceIds ?? safetyMedicineInstanceIds;

  const { fields } = rxState;
  const medicines = fields.medicines;
  const { flush: autoSaveFlush, savedAt } = autoSave;
  const allergyQuery = usePatientAllergiesQuery(token, patientId ?? "");
  const queryClient = useQueryClient();

  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewVM, setPreviewVM] = useState<PatientRxViewModel | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preSendWarnings, setPreSendWarnings] =
    useState<ReadonlyArray<PreSendWarning> | null>(null);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<string | null>(null);
  const [printBusy, setPrintBusy] = useState(false);
  const [revisionReasonOpen, setRevisionReasonOpen] = useState(false);
  const [revisionReasonBusy, setRevisionReasonBusy] = useState(false);
  const [revisionReasonError, setRevisionReasonError] = useState<string | null>(
    null,
  );
  const [deliveryPrompt, setDeliveryPrompt] = useState<{
    resend: boolean;
    reprint: boolean;
  } | null>(null);
  const pendingLeaveRef = useRef<RxReviseLeaveAction | null>(null);
  const justCreatedRevisionIdRef = useRef<string | null>(null);
  const deliverySourceRef = useRef<{ sent: boolean; printed: boolean } | null>(
    null,
  );

  const finishAfterSendRef = useRef(false);
  const printAfterSendRef = useRef(false);
  const readyCopyRef = useRef<ReadyCopy | null>(null);
  const makingReadyRef = useRef<Promise<void> | null>(null);
  const mountedRef = useRef(true);
  const previewOpenRef = useRef(previewOpen);
  previewOpenRef.current = previewOpen;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const doctorMetaRef = useRef<{
    doctorName: string;
    doctorSpecialty: string | null;
    clinicName: string | null;
    clinicAddress: string | null;
    timezone: string;
    qualifications: string | null;
    logoUrl: string | null;
    headerUrl: string | null;
    footerUrl: string | null;
    headerHeightMm: number;
    footerHeightMm: number;
    letterheadPreset: "classic" | "centred" | "preprinted" | "banner" | null;
    accentColor: string | null;
    chromeColor: string | null;
    patientColor: string | null;
    logoSize: "small" | "medium" | "large";
    patientIdentityPreset: "open_letter" | "compact" | "grid";
    showPatientPhone: boolean;
    showPatientGuardian: boolean;
    showPatientMrn: boolean;
    showPatientAddress: boolean;
    footerLine: string | null;
    hideHaloCredit: boolean;
    backgroundUrl: string | null;
    backgroundPreset: "none" | "paper" | "cross" | "upload";
    backgroundOpacity: number;
    headerFit: "fit" | "fill" | "stretch";
    footerFit: "fit" | "fill" | "stretch";
    backgroundFit: "fit" | "fill" | "stretch";
    headerTextSize: "small" | "medium" | "large";
    patientTextSize: "small" | "medium" | "large";
    bodyTextSize: "small" | "medium" | "large";
    pageSize: "a4" | "a5";
    preprintMarginTopMm: number;
    preprintMarginBottomMm: number;
    pageMarginTopMm: number;
    pageMarginRightMm: number;
    pageMarginBottomMm: number;
    pageMarginLeftMm: number;
  } | null>(null);
  const doctorMetaLoadRef = useRef<Promise<void> | null>(null);

  const canSend = canSendPrescription(cockpitState);
  const hasRxId = Boolean(
    shell?.prescription?.id ?? prescriptionIdRef?.current
  );
  const canPrint = hasRxId || canSend;
  /** An issued or closed slip is written only when the doctor changes it. */
  const stillOpen = cockpitState !== "ended" && shell?.noteClosed !== true;
  const issuedPendingReissue = needsReissue(shell?.prescription, {
    isDirty,
    skipId: justCreatedRevisionIdRef.current,
  });
  const canFinish =
    cockpitState !== "terminal" &&
    ((Boolean(onFinish) && cockpitState !== "ended") || issuedPendingReissue);

  const endedDirtyPrevRef = useRef({
    ended: cockpitState === "ended",
    dirty: isDirty,
  });
  useEffect(() => {
    const prev = endedDirtyPrevRef.current;
    const ended = cockpitState === "ended";
    const becameDirty = isDirty && !prev.dirty;
    if (becameDirty && prev.ended && ended) {
      onParkAdvanceForEdit?.();
    }
    endedDirtyPrevRef.current = { ended, dirty: isDirty };
  }, [cockpitState, isDirty, onParkAdvanceForEdit]);

  const buildPreviewViewModel = useCallback((): PatientRxViewModel => {
    const meta = doctorMetaRef.current;
    // Same options as the save, so the preview shows the text that will print
    // (a remote visit words its normal examination differently).
    const payload = buildRxPayload(fields, {
      consultationType: rxState.consultationType,
    });
    return {
      doctorName: meta?.doctorName ?? "Doctor",
      doctorSpecialty: meta?.doctorSpecialty ?? null,
      qualifications: meta?.qualifications ?? null,
      clinicName: meta?.clinicName ?? null,
      clinicAddress: meta?.clinicAddress ?? null,
      logoUrl: meta?.logoUrl ?? null,
      headerUrl: meta?.headerUrl ?? null,
      footerUrl: meta?.footerUrl ?? null,
      headerHeightMm: meta?.headerHeightMm ?? 35,
      footerHeightMm: meta?.footerHeightMm ?? 20,
      letterheadPreset: meta?.letterheadPreset ?? null,
      accentColor: meta?.accentColor ?? null,
      chromeColor: meta?.chromeColor ?? null,
      patientColor: meta?.patientColor ?? null,
      logoSize: meta?.logoSize ?? "medium",
      patientIdentityPreset: meta?.patientIdentityPreset ?? "open_letter",
      showPatientPhone: meta?.showPatientPhone !== false,
      showPatientGuardian: meta?.showPatientGuardian !== false,
      showPatientMrn: meta?.showPatientMrn !== false,
      showPatientAddress: meta?.showPatientAddress !== false,
      footerLine: meta?.footerLine ?? null,
      hideHaloCredit: meta?.hideHaloCredit === true,
      backgroundUrl: meta?.backgroundUrl ?? null,
      backgroundPreset: meta?.backgroundPreset ?? "none",
      backgroundOpacity: meta?.backgroundOpacity ?? 15,
      headerFit: meta?.headerFit ?? "stretch",
      footerFit: meta?.footerFit ?? "stretch",
      backgroundFit: meta?.backgroundFit ?? "fill",
      headerTextSize: meta?.headerTextSize ?? "medium",
      patientTextSize: meta?.patientTextSize ?? "medium",
      bodyTextSize: meta?.bodyTextSize ?? "medium",
      pageSize: meta?.pageSize ?? "a4",
      preprintMarginTopMm: meta?.preprintMarginTopMm ?? 40,
      preprintMarginBottomMm: meta?.preprintMarginBottomMm ?? 30,
      pageMarginTopMm: meta?.pageMarginTopMm ?? 12,
      pageMarginRightMm: meta?.pageMarginRightMm ?? 12,
      pageMarginBottomMm: meta?.pageMarginBottomMm ?? 12,
      pageMarginLeftMm: meta?.pageMarginLeftMm ?? 12,
      patientName: patientName?.trim() || "Patient",
      visitDateLabel: formatPreviewVisitDate(patientIdentity?.visitDate),
      patientAge: formatPreviewAgeYears(patientIdentity?.ageYears),
      patientGender: patientIdentity?.sex ?? null,
      patientPhone: patientIdentity?.phone?.trim() || null,
      guardianName: patientIdentity?.guardianName?.trim() || null,
      guardianRelation: patientIdentity?.guardianRelation?.trim() || null,
      medicalRecordNumber: patientIdentity?.mrn?.trim() || null,
      allergies:
        !patientId || allergyQuery.isFetched
          ? formatAllergiesForOutput(allergyQuery.data?.allergies, {
              noKnownAllergies: allergyQuery.data?.noKnownAllergies,
            })
          : undefined,
      cc: payload.cc,
      hopi: payload.hopi,
      vitals: formatVitalsForOutput({
        vitalsBpSystolic: payload.vitalsBpSystolic,
        vitalsBpDiastolic: payload.vitalsBpDiastolic,
        vitalsHr: payload.vitalsHr,
        vitalsTempC: payload.vitalsTempC,
        vitalsSpo2: payload.vitalsSpo2,
        vitalsWtKg: payload.vitalsWtKg,
        vitalsHtCm: payload.vitalsHtCm,
        vitalsRr: payload.vitalsRr,
        vitalsPainScore: payload.vitalsPainScore,
        vitalsGlucoseMgDl: payload.vitalsGlucoseMgDl,
        vitalsGcsTotal: payload.vitalsGcsTotal,
        vitalsBpPosture: payload.vitalsBpPosture,
        vitalsBpLimb: payload.vitalsBpLimb,
        note: payload.vitalsJson?.sectionNote ?? null,
      }),
      examinationFindings: payload.examinationFindings?.trim() || null,
      socialHistory: formatSocialHistoryForOutput(
        payload.socialHistory,
        payload.socialHistoryStructured
      ),
      provisionalDiagnosis: payload.provisionalDiagnosis,
      investigations: payload.investigations,
      advice: payload.advice,
      followUp: resolveFollowUpForOutput(
        payload.followUp,
        payload.followUpValue,
        payload.followUpUnit
      ),
      patientEducation: null,
      referral: payload.referral,
      customSubsections: sanitizeCustomSubsectionsForOutput(
        payload.customSubsections
      ),
      assessmentCustomSections: sanitizeCustomSubsectionsForOutput(
        payload.assessmentCustomSections
      ),
      planCustomSections: sanitizeCustomSubsectionsForOutput(
        payload.planCustomSections
      ),
      objectiveCustomSections: sanitizeCustomSubsectionsForOutput(
        payload.objectiveCustomSections
      ),
      medicines: payload.medicines.map((m) => ({
        medicineName: m.medicineName,
        dosage: m.dosage || null,
        route: m.route || null,
        routeCode: m.routeCode,
        frequency: m.frequency || null,
        frequencyCode: m.frequencyCode,
        duration: m.duration || null,
        durationValue: m.durationValue,
        durationUnit: m.durationUnit,
        instructions: m.instructions || null,
        doseQty: m.doseQty,
        doseUnit: m.doseUnit,
        form: m.form,
        foodTiming: m.foodTiming,
      })),
    };
  }, [
    fields,
    rxState.consultationType,
    patientName,
    patientIdentity,
    patientId,
    allergyQuery.data,
    allergyQuery.isFetched,
  ]);

  const ensureDoctorMeta = useCallback(async () => {
    if (doctorMetaRef.current) return;
    if (!doctorMetaLoadRef.current) {
      doctorMetaLoadRef.current = (async () => {
        try {
          const supabase = createClient();
          const [{ data: userResp }, settingsRes] = await Promise.all([
            supabase.auth.getUser(),
            queryClient
              .fetchQuery(doctorSettingsQueryOptions(token))
              .catch(() => null),
          ]);
          const meta =
            (userResp.user?.user_metadata as
              | { full_name?: string; name?: string }
              | null
              | undefined) ?? {};
          // A guess from the email is for a slip with no clinic name only:
          // it must not print as the doctor's name under the clinic's.
          const hasClinicName = Boolean(
            settingsRes?.data?.settings?.practice_name?.trim(),
          );
          const rawName =
            (typeof meta.full_name === "string" && meta.full_name.trim()) ||
            (typeof meta.name === "string" && meta.name.trim()) ||
            (!hasClinicName && userResp.user?.email
              ? userResp.user.email.split("@")[0]
              : "") ||
            "";
          const doctorName = rawName
            ? rawName.toLowerCase().startsWith("dr")
              ? rawName.replace(/^dr\.?\s*/i, "Dr. ")
              : `Dr. ${rawName}`
            : "Doctor";
          const settings = settingsRes?.data?.settings ?? null;
          doctorMetaRef.current = {
            doctorName,
            doctorSpecialty: settings?.specialty?.trim() || null,
            clinicName: settings?.practice_name?.trim() || null,
            clinicAddress: settings?.address_summary?.trim() || null,
            timezone: settings?.timezone || "Asia/Kolkata",
            qualifications: settings?.qualifications?.trim() || null,
            logoUrl: settings?.logo_preview_url ?? null,
            headerUrl: settings?.header_preview_url ?? null,
            footerUrl: settings?.footer_preview_url ?? null,
            headerHeightMm: settings?.header_height_mm ?? 35,
            footerHeightMm: settings?.footer_height_mm ?? 20,
            letterheadPreset: settings?.letterhead_preset ?? null,
            accentColor: settings?.letterhead_accent_color ?? null,
            chromeColor: settings?.letterhead_chrome_color ?? null,
            patientColor: settings?.letterhead_patient_color ?? null,
            logoSize: settings?.logo_size ?? "medium",
            patientIdentityPreset:
              settings?.patient_identity_preset ?? "open_letter",
            showPatientPhone: settings?.show_patient_phone !== false,
            showPatientGuardian: settings?.show_patient_guardian !== false,
            showPatientMrn: settings?.show_patient_mrn !== false,
            showPatientAddress: settings?.show_patient_address !== false,
            footerLine: settings?.letterhead_footer_line ?? null,
            hideHaloCredit: settings?.hide_halo_credit === true,
            backgroundPreset: settings?.letterhead_background_preset ?? "none",
            backgroundOpacity: settings?.letterhead_background_opacity ?? 15,
            headerFit: settings?.letterhead_header_fit ?? "stretch",
            footerFit: settings?.letterhead_footer_fit ?? "stretch",
            backgroundFit: settings?.letterhead_background_fit ?? "fill",
            headerTextSize: settings?.letterhead_header_text_size ?? "medium",
            patientTextSize: settings?.letterhead_patient_text_size ?? "medium",
            bodyTextSize: settings?.letterhead_body_text_size ?? "medium",
            pageSize: settings?.page_size === "a5" ? "a5" : "a4",
            preprintMarginTopMm: settings?.preprint_margin_top_mm ?? 40,
            preprintMarginBottomMm: settings?.preprint_margin_bottom_mm ?? 30,
            pageMarginTopMm: settings?.page_margin_top_mm ?? 12,
            pageMarginRightMm: settings?.page_margin_right_mm ?? 12,
            pageMarginBottomMm: settings?.page_margin_bottom_mm ?? 12,
            pageMarginLeftMm: settings?.page_margin_left_mm ?? 12,
            backgroundUrl:
              settings?.letterhead_background_preset === "paper"
                ? "/letterhead/bg-paper.png"
                : settings?.letterhead_background_preset === "cross"
                  ? "/letterhead/bg-cross.png"
                  : settings?.letterhead_background_preset === "upload"
                    ? (settings?.background_preview_url ?? null)
                    : null,
          };
        } catch {
          doctorMetaRef.current = {
            doctorName: "Doctor",
            doctorSpecialty: null,
            clinicName: null,
            clinicAddress: null,
            timezone: "Asia/Kolkata",
            qualifications: null,
            logoUrl: null,
            headerUrl: null,
            footerUrl: null,
            headerHeightMm: 35,
            footerHeightMm: 20,
            letterheadPreset: null,
            accentColor: null,
            chromeColor: null,
            patientColor: null,
            logoSize: "medium",
            patientIdentityPreset: "open_letter",
            showPatientPhone: true,
            showPatientGuardian: true,
            showPatientMrn: true,
            showPatientAddress: true,
            footerLine: null,
            hideHaloCredit: false,
            backgroundUrl: null,
            backgroundPreset: "none",
            backgroundOpacity: 15,
            headerFit: "stretch",
            footerFit: "stretch",
            backgroundFit: "fill",
            headerTextSize: "medium",
            patientTextSize: "medium",
            bodyTextSize: "medium",
            pageSize: "a4",
            preprintMarginTopMm: 40,
            preprintMarginBottomMm: 30,
            pageMarginTopMm: 12,
            pageMarginRightMm: 12,
            pageMarginBottomMm: 12,
            pageMarginLeftMm: 12,
          };
        } finally {
          doctorMetaLoadRef.current = null;
        }
      })();
    }
    return doctorMetaLoadRef.current;
  }, [queryClient, token]);

  useEffect(() => {
    void ensureDoctorMeta();
  }, [ensureDoctorMeta]);

  const dropReadyCopy = useCallback(() => {
    const frame = readyCopyRef.current?.frame;
    readyCopyRef.current = null;
    if (!frame) return;
    frame.dropped = true;
    if (frame.iframe) discardPrintIframe(frame.iframe);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      dropReadyCopy();
    };
  }, [dropReadyCopy]);

  useEffect(() => {
    return () => endPrintAdvanceHold();
  }, [appointmentId]);

  /** The server prints what is stored. True when that is what the screen shows. */
  const isScreenSaved = useCallback((): boolean => {
    const saved = savedCopyRef.current;
    return (
      saved !== null &&
      saved.prescriptionId === prescriptionIdRef?.current &&
      saved.content === JSON.stringify(buildPayload())
    );
  }, [buildPayload, prescriptionIdRef, savedCopyRef]);

  const matchedRxRef = useRef<unknown>(null);
  /**
   * An ended visit is not saved just to look at it, so there is no save to
   * match. If the screen adds nothing to the prescription that was loaded (the
   * desk's vitals can), the stored one is what the screen shows. Asked once for
   * each loaded prescription: later, only a real save may say so.
   */
  const matchLoadedCopy = useCallback(() => {
    const rx = shell?.prescription;
    if (
      !rx ||
      isDirtyRef.current ||
      matchedRxRef.current === rx ||
      rx.id !== prescriptionIdRef?.current ||
      savedCopyRef.current?.prescriptionId === rx.id
    ) {
      return;
    }
    const options = { consultationType: shell?.providerProps.consultationType };
    const loaded = buildRxPayload(
      rxFormFieldsFromPrescription(rx, undefined, options),
      options,
    );
    const onScreen = buildPayload();
    if (printedWords(loaded) !== printedWords(onScreen)) return;
    matchedRxRef.current = rx;
    savedCopyRef.current = {
      prescriptionId: rx.id,
      content: JSON.stringify(onScreen),
    };
  }, [
    buildPayload,
    prescriptionIdRef,
    savedCopyRef,
    shell?.prescription,
    shell?.providerProps.consultationType,
  ]);

  /**
   * Without `force`, only the doctor's own edits are written. With it, also
   * what was filled in for them, such as the desk's vitals.
   */
  const persistDraftForCommit = useCallback(
    async (opts?: { force?: boolean }) => {
      if (!isDirtyRef.current) {
        if (isScreenSaved()) return;
        if (prescriptionIdRef?.current && !opts?.force) return;
      }
      await autoSaveFlush({ force: true });
    },
    [autoSaveFlush, isScreenSaved, prescriptionIdRef]
  );

  const requestRevisionIfNeeded = useCallback(
    (action: RxReviseLeaveAction): boolean => {
      const skipId = justCreatedRevisionIdRef.current;
      const currentId =
        prescriptionIdRef?.current ?? shell?.prescription?.id ?? null;
      if (skipId && currentId === skipId) return false;
      if (
        !needsReissue(shell?.prescription, {
          isDirty,
          skipId,
        })
      ) {
        return false;
      }
      pendingLeaveRef.current = action;
      setRevisionReasonError(null);
      setRevisionReasonOpen(true);
      return true;
    },
    [isDirty, prescriptionIdRef, shell?.prescription],
  );

  const adoptRevision = useCallback(
    async (reason: RevisionReason): Promise<string> => {
      await persistDraftForCommit();
      const sourceId =
        shell?.prescription?.id ?? prescriptionIdRef?.current ?? null;
      if (!sourceId) {
        throw new Error("No prescription to revise.");
      }
      const source = shell?.prescription;
      if (source) {
        deliverySourceRef.current = {
          sent: sourceWasSent(source),
          printed: sourceWasPrinted(source),
        };
      }
      const result = await reissuePrescription(token, sourceId, reason);
      const next = result.data.prescription;
      justCreatedRevisionIdRef.current = next.id;
      if (prescriptionIdRef) prescriptionIdRef.current = next.id;
      replaceRxNotSentSlip(appointmentId, next.id);
      shell?.setPrescription(next);
      shell?.setAttachments(next.prescription_attachments ?? []);
      dropReadyCopy();
      return next.id;
    },
    [
      appointmentId,
      dropReadyCopy,
      persistDraftForCommit,
      prescriptionIdRef,
      shell,
      token,
    ],
  );

  const showDeliveryPromptFor = useCallback((action: RxReviseLeaveAction) => {
    const source = deliverySourceRef.current;
    if (!source) return;
    const resend = source.sent && action !== "send";
    const reprint = source.printed && action !== "print";
    if (resend || reprint) setDeliveryPrompt({ resend, reprint });
  }, []);

  const {
    given: previewHandouts,
    guides: guidesToPrint,
    setPicked: pickGuideToPrint,
    loadPicked: loadPickedGuides,
  } = useGuidesOnPaper(token, shell?.prescription?.id, previewOpen);

  /** Guides that go on the same paper. On the clinic's own pad they do not. */
  const guidesWithRx = useCallback(
    async (rxId: string): Promise<string[] | undefined> => {
      if (doctorMetaRef.current?.letterheadPreset === "preprinted") return undefined;
      const picked = await loadPickedGuides(rxId);
      return picked.length > 0 ? picked : undefined;
    },
    [loadPickedGuides],
  );

  /**
   * Save is the caller's job on the first try. A mismatch means the stored
   * rows were not the list on screen (save still in the delete/insert
   * window, or a stale snapshot). Save again and refetch. Never hand the
   * printer a PDF that failed this check.
   */
  const fetchVerifiedPdf = useCallback(
    async (
      rxId: string,
      { withGuides }: { withGuides: boolean },
    ): Promise<{ blob: Blob; filename: string }> => {
      const handoutIds = withGuides ? await guidesWithRx(rxId) : undefined;
      let lastError: unknown;
      for (let attempt = 0; attempt < PRINT_MEDICINE_ATTEMPTS; attempt += 1) {
        if (attempt > 0) {
          savedCopyRef.current = null;
          await autoSaveFlush({ force: true });
        }
        const medicineKey = rxPdfWarmMedicineKey(buildPayload().medicines);
        try {
          const result = await fetchPrescriptionPdf(token, rxId, {
            medicineKey,
            handoutIds,
          });
          if (rxPdfWarmMedicineKey(buildPayload().medicines) !== medicineKey) {
            lastError = new Error(
              "Prescription medicines were not ready to print. Nothing was printed.",
            );
            continue;
          }
          return result;
        } catch (err) {
          lastError = err;
          if (!isRxMedicineMismatch(err)) throw err;
        }
      }
      if (lastError instanceof Error) throw lastError;
      throw new Error(
        "Prescription medicines were not ready to print. Nothing was printed.",
      );
    },
    [autoSaveFlush, buildPayload, guidesWithRx, savedCopyRef, token],
  );

  const printKeyNow = useCallback(
    (rxId: string): string =>
      JSON.stringify([
        patientName ?? null,
        patientIdentity ?? null,
        queryClient.getQueryData(
          patientAllergiesQueryOptions(token, patientId ?? "").queryKey,
        ) ?? null,
        givenHandoutsPrintKey(queryClient, rxId),
      ]),
    [patientId, patientIdentity, patientName, queryClient, token],
  );

  /** The file in waiting, only if it is exactly what the screen shows now. */
  const usableReadyCopy = useCallback((): ReadyCopy | null => {
    const copy = readyCopyRef.current;
    if (!copy || copy.savedCopy !== savedCopyRef.current || !isScreenSaved()) {
      return null;
    }
    if (Date.now() - copy.madeAt > READY_COPY_MAX_AGE_MS) return null;
    return copy.printKey === printKeyNow(copy.savedCopy.prescriptionId)
      ? copy
      : null;
  }, [isScreenSaved, printKeyNow, savedCopyRef]);

  /**
   * Make the PDF before it is asked for. Calls run one after another, and one
   * that finds a good file already there does nothing.
   */
  const makeReady = useCallback(
    (opts: { save: boolean; load: boolean }): Promise<void> => {
      const run = async (): Promise<void> => {
        if (opts.save) await persistDraftForCommit({ force: stillOpen });
        if (!stillOpen) matchLoadedCopy();
        const rxId = prescriptionIdRef?.current;
        if (!rxId || !isScreenSaved()) return;
        // These are part of printKey, so they must not arrive after the file.
        await Promise.all([
          ensureDoctorMeta(),
          queryClient
            .ensureQueryData({
              queryKey: queryKeys.handouts.given(rxId),
              queryFn: () => fetchPrescriptionHandouts(token, rxId),
            })
            .catch(() => undefined),
          patientId
            ? queryClient
                .ensureQueryData(patientAllergiesQueryOptions(token, patientId))
                .catch(() => undefined)
            : undefined,
        ]);
        const savedCopy = savedCopyRef.current;
        if (!mountedRef.current || !savedCopy || !isScreenSaved()) return;
        let copy = usableReadyCopy();
        if (!copy) {
          dropReadyCopy();
          const made: ReadyCopy = {
            savedCopy,
            printKey: printKeyNow(rxId),
            madeAt: Date.now(),
            blob: guidesWithRx(rxId)
              .then((handoutIds) =>
                fetchPrescriptionPdf(token, rxId, {
                  medicineKey: rxPdfWarmMedicineKey(buildPayload().medicines),
                  handoutIds,
                }),
              )
              .then(({ blob }) => blob),
            frame: null,
          };
          made.blob.catch(() => {
            if (readyCopyRef.current === made) readyCopyRef.current = null;
          });
          readyCopyRef.current = made;
          copy = made;
        }
        if (opts.load) loadIntoFrame(copy);
      };
      const before = makingReadyRef.current;
      const job = before ? before.then(run, run) : run();
      makingReadyRef.current = job;
      const done = () => {
        if (makingReadyRef.current === job) makingReadyRef.current = null;
      };
      job.then(done, done);
      return job;
    },
    [
      buildPayload,
      dropReadyCopy,
      ensureDoctorMeta,
      guidesWithRx,
      isScreenSaved,
      matchLoadedCopy,
      patientId,
      persistDraftForCommit,
      prescriptionIdRef,
      printKeyNow,
      queryClient,
      savedCopyRef,
      stillOpen,
      token,
      usableReadyCopy,
    ],
  );
  const makeReadyRef = useRef(makeReady);
  makeReadyRef.current = makeReady;

  /** Waiting for a file that is being made is shorter than starting another. */
  const waitForReadyCopy = useCallback(async (): Promise<ReadyCopy | null> => {
    await makingReadyRef.current?.catch(() => undefined);
    return usableReadyCopy();
  }, [usableReadyCopy]);

  const openPreview = useCallback(() => {
    void (async () => {
      setCommitError(null);
      if (!doctorMetaRef.current) {
        setPreviewLoading(true);
        try {
          await ensureDoctorMeta();
        } finally {
          setPreviewLoading(false);
        }
      }
      setPreviewVM(buildPreviewViewModel());
      setPreviewOpen(true);
      void makeReady({ save: true, load: true }).catch(() => undefined);
    })();
  }, [ensureDoctorMeta, buildPreviewViewModel, makeReady]);

  const prewarmOnIntent = useCallback(() => {
    void makeReady({ save: true, load: true }).catch(() => undefined);
  }, [makeReady]);

  // A doctor who prints every slip should not wait for it after the last word.
  useEffect(() => {
    if (!savedAt || isDirty || previewOpen || !stillOpen) return;
    const timer = window.setTimeout(() => {
      if (!readAlsoPrintPreference()) return;
      // Not loaded into a frame yet: that could take the focus from typing.
      void makeReadyRef
        .current({ save: false, load: false })
        .catch(() => undefined);
    }, READY_COPY_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [isDirty, previewOpen, savedAt, stillOpen]);

  const closePreview = useCallback(() => {
    setPreviewOpen(false);
  }, []);

  // A tick, a guide or an allergy changes what will print, so the file in
  // waiting is made again.
  const pickedGuides = guidesToPrint
    .filter((guide) => guide.picked)
    .map((guide) => guide.id)
    .join(",");
  useEffect(() => {
    if (!previewOpen) return;
    const timer = window.setTimeout(() => {
      // Nothing is waiting yet: the first one will have these.
      if (!readyCopyRef.current) return;
      void makeReadyRef
        .current({ save: false, load: true })
        .catch(() => undefined);
    }, GUIDE_PICK_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [allergyQuery.data, pickedGuides, previewHandouts, previewOpen]);

  const printGuidesApart = useCallback(async () => {
    const rxId = shell?.prescription?.id ?? prescriptionIdRef?.current;
    if (!rxId) return;
    setCommitError(null);
    setPrintBusy(true);
    try {
      const blob = await fetchHandoutsPdf(token, rxId, await loadPickedGuides(rxId));
      await printPdfObjectUrl(URL.createObjectURL(pdfBlobForObjectUrl(blob)));
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : "Could not print the guides");
    } finally {
      setPrintBusy(false);
    }
  }, [loadPickedGuides, prescriptionIdRef, shell?.prescription?.id, token]);

  const previewWithGuides = useMemo(
    () =>
      previewVM && {
        ...previewVM,
        guideTitles: (previewHandouts ?? [])
          .filter((handout) => !handout.hiddenFromPatients)
          .map((handout) => handout.title),
      },
    [previewHandouts, previewVM],
  );

  const previewMedicineKey = fields.medicines
    .map((m) =>
      [
        m.medicineName,
        m.dosage,
        m.doseQty,
        m.doseUnit,
        m.frequency,
        m.duration,
        m.instructions,
      ].join("\u0002"),
    )
    .join("\u0001");

  useEffect(() => {
    if (!previewOpen) return;
    setPreviewVM(buildPreviewViewModel());
    // Refresh when allergies land or the medicine list changes. Do not
    // depend on buildPreviewViewModel (it changes with every field).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewOpen, previewMedicineKey, allergyQuery.isFetched, allergyQuery.data]);

  const emitPreSendTelemetryFor = useCallback(
    (
      warnings: ReadonlyArray<PreSendWarning>,
      outcome: "cancelled" | "edited" | "sent-anyway"
    ): void => {
      const counts: Partial<Record<PreSendWarningKind, number>> = {};
      let ddiSeverity: InteractionRow["severity"] | undefined;
      for (const w of warnings) {
        switch (w.kind) {
          case "unacked-desk-allergy":
          case "unacked-allergy":
          case "unacked-ddi":
            counts[w.kind] = (counts[w.kind] ?? 0) + w.count;
            if (w.kind === "unacked-ddi") {
              ddiSeverity = w.highestSeverity;
            }
            break;
          case "no-diagnosis":
          case "empty-rx":
            counts[w.kind] = (counts[w.kind] ?? 0) + 1;
            break;
        }
      }
      emitPreSendOutcome({
        rxId: prescriptionIdRef?.current ?? null,
        appointmentId,
        warningKinds: warningKindsForTelemetry(warnings),
        warningCounts: counts,
        ...(ddiSeverity ? { highestDdiSeverity: ddiSeverity } : {}),
        outcome,
        occurredAt: new Date().toISOString(),
      });
    },
    [appointmentId, prescriptionIdRef]
  );

  const focusEditTarget = useCallback((target: PreSendFocusTarget) => {
    if (typeof document === "undefined") return;
    const el = document.getElementById(target);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (
      typeof (el as HTMLElement).focus === "function" &&
      (el.tagName === "INPUT" || el.tagName === "TEXTAREA")
    ) {
      (el as HTMLInputElement | HTMLTextAreaElement).focus();
      return;
    }
    const inner = el.querySelector<HTMLElement>(
      "input, textarea, button, [tabindex]:not([tabindex='-1'])"
    );
    inner?.focus();
  }, []);

  /**
   * pf-11 / v3 advance gate. Print parks on this visit so the next-patient
   * jump cannot unload the iframe (Chrome then hides the system dialog).
   */
  const setAdvanceCancelled = useCallback(
    (cancelled: boolean) => {
      try {
        const key = `pf11_cancelled_${appointmentId}`;
        if (cancelled) sessionStorage.setItem(key, "1");
        else sessionStorage.removeItem(key);
      } catch {
        // private mode / SSR
      }
    },
    [appointmentId]
  );

  const releasePrintAdvanceHold = useCallback(() => {
    endPrintAdvanceHold();
    setAdvanceCancelled(false);
  }, [setAdvanceCancelled]);

  const performSaveAndSend = useCallback(async () => {
    setCommitError(null);
    setCommitSuccess(null);
    setSaving(true);
    const shouldPrint = printAfterSendRef.current;
    const shouldFinish = finishAfterSendRef.current;
    printAfterSendRef.current = false;
    finishAfterSendRef.current = false;
    try {
      let ready = shouldPrint ? usableReadyCopy() : null;
      if (shouldPrint && !ready) ready = await waitForReadyCopy();

      const mustSave =
        !prescriptionIdRef?.current ||
        isDirtyRef.current ||
        (stillOpen && !isScreenSaved());
      if (!ready && mustSave) {
        try {
          await persistDraftForCommit({ force: true });
        } catch (saveErr) {
          setCommitError(
            saveErr instanceof Error
              ? `Save failed before send: ${saveErr.message}`
              : "Save failed before send"
          );
          return;
        }
      }
      const rxId = prescriptionIdRef?.current;
      if (!rxId) {
        setCommitError("Prescription was not saved. Please try again.");
        return;
      }

      let printJob: Promise<void> | null = null;
      if (shouldPrint) {
        beginPrintAdvanceHold();
        setAdvanceCancelled(true);
        const printFresh = async () => {
          const { blob } = await fetchVerifiedPdf(rxId, { withGuides: true });
          await printPdfObjectUrl(
            URL.createObjectURL(pdfBlobForObjectUrl(blob)),
            { onDialogClosed: releasePrintAdvanceHold },
          );
        };
        printJob = ready
          ? printReadyCopy(ready, releasePrintAdvanceHold).catch(printFresh)
          : printFresh();
      }
      printJob?.catch(() => undefined);

      // The next patient replaces this visit, and its messages with it.
      const leavesVisit = shouldFinish && cockpitState !== "ended";
      const alertNotSent = () => {
        if (!leavesVisit && mountedRef.current) return;
        addRxNotSent({
          prescriptionId: rxId,
          appointmentId,
          patientName: patientName?.trim() || null,
        });
      };
      clearRxNotSent(appointmentId);

      setCommitSuccess("Sending to patient…");
      void sendPrescriptionToPatient(token, rxId)
        .then(async (sendRes) => {
          const { sent, channels } = sendRes.data;
          if (sent) {
            setCommitSuccess(
              channels?.email
                ? "Prescription saved and sent to patient (email)."
                : "Prescription saved and sent to patient."
            );
          } else {
            setCommitSuccess(
              sendRes.data.reason === "no_patient_link"
                ? "Prescription saved. Could not send (no email on file)."
                : "Prescription saved. Send to patient failed."
            );
            // With no email on file, trying again would not help.
            if (sendRes.data.reason !== "no_patient_link") alertNotSent();
          }
          onSuccess?.();
          if (sent) {
            // From now on the stored file is the slip, so print that one.
            dropReadyCopy();
            if (!leavesVisit && previewOpenRef.current) {
              void makeReadyRef
                .current({ save: false, load: true })
                .catch(() => undefined);
            }
            try {
              await onSent?.(rxId);
            } catch {
              // Soft failure — Rx already sent.
            }
          }
        })
        .catch((err) => {
          setCommitError(
            err instanceof Error ? err.message : "Failed to save and send"
          );
          alertNotSent();
        });

      // Open print on this visit, then wrap up. Do not wait for Chrome's
      // close signal — matchMedia often never fires and the modal hung.
      if (printJob) {
        try {
          await printJob;
        } catch (printErr) {
          releasePrintAdvanceHold();
          setAdvanceCancelled(true);
          setCommitError(
            printErr instanceof Error
              ? printErr.message
              : "Could not open the print dialog"
          );
          if (shouldFinish && cockpitState !== "ended") {
            setPreviewOpen(false);
            void Promise.resolve(onFinish?.())
              .catch(() => {
                // handleFinishVisit already surfaces wrap-up errors.
              })
              .finally(() => {
                setAdvanceCancelled(true);
              });
          }
          return;
        }
      }

      if (shouldFinish) {
        if (cockpitState === "ended") {
          // Revision / reopen — stay on this token. Queue jump is
          // only for a first-time live OPD wrap-up.
          onParkAdvanceForEdit?.();
          if (shouldPrint) setPreviewOpen(false);
          return;
        }
        setPreviewOpen(false);
        void Promise.resolve(onFinish?.()).catch(() => {
          // handleFinishVisit already surfaces wrap-up errors.
        });
        if (shouldPrint) {
          onArmAdvance?.();
        }
      }
    } catch (err) {
      setCommitError(
        err instanceof Error ? err.message : "Failed to save and send"
      );
    } finally {
      setSaving(false);
    }
  }, [
    appointmentId,
    patientName,
    persistDraftForCommit,
    isScreenSaved,
    usableReadyCopy,
    waitForReadyCopy,
    dropReadyCopy,
    setAdvanceCancelled,
    releasePrintAdvanceHold,
    prescriptionIdRef,
    fetchVerifiedPdf,
    token,
    onSuccess,
    onSent,
    onFinish,
    onArmAdvance,
    onParkAdvanceForEdit,
    cockpitState,
    stillOpen,
  ]);

  const handleSaveAndSend = useCallback(async () => {
    const isStructured = entryMode === "structured" || entryMode === "both";
    const filledMedicineCount = isStructured
      ? medicines.filter((m) => m.medicineName.trim()).length
      : 0;

    const warnings = computePreSendWarnings({
      filledMedicineCount,
      hasInvestigations:
        isStructured && fields.investigationsOrders.trim().length > 0,
      hasPatientEducation:
        isStructured &&
        (fields.advice.trim().length > 0 ||
          fields.patientEducation.trim().length > 0),
      hasDiagnosis: isStructured
        ? fields.provisionalDiagnosis.trim().length > 0
        : true,
      hasAttachments: attachments.length > 0,
      allergyMatches: formAllergyMatches,
      medicineInstanceIds,
      ddiInteractions,
      isAcked,
      unacceptedDeskAllergies,
    });
    if (warnings.length === 0) {
      await performSaveAndSend();
      return;
    }
    setPreSendWarnings(warnings);
  }, [
    entryMode,
    medicines,
    fields,
    attachments.length,
    formAllergyMatches,
    unacceptedDeskAllergies,
    medicineInstanceIds,
    ddiInteractions,
    isAcked,
    performSaveAndSend,
  ]);

  const sendRx = useCallback(() => {
    discardPendingChartChanges();
    finishAfterSendRef.current = false;
    printAfterSendRef.current = false;
    if (requestRevisionIfNeeded("send")) return;
    void handleSaveAndSend();
  }, [handleSaveAndSend, requestRevisionIfNeeded]);

  const sendAndFinish = useCallback(() => {
    discardPendingChartChanges();
    finishAfterSendRef.current = true;
    printAfterSendRef.current = false;
    if (requestRevisionIfNeeded("send")) return;
    void handleSaveAndSend();
  }, [handleSaveAndSend, requestRevisionIfNeeded]);

  const sendFinishAndPrint = useCallback(() => {
    discardPendingChartChanges();
    finishAfterSendRef.current = true;
    printAfterSendRef.current = true;
    if (requestRevisionIfNeeded("send")) return;
    void handleSaveAndSend();
  }, [handleSaveAndSend, requestRevisionIfNeeded]);

  const finishVisit = useCallback(() => {
    if (requestRevisionIfNeeded("finish")) return;
    setPreviewOpen(false);
    setAdvanceCancelled(true);
    if (cockpitState !== "ended") onFinish?.();
  }, [cockpitState, onFinish, requestRevisionIfNeeded, setAdvanceCancelled]);

  const downloadPrescription = useCallback(async () => {
    setCommitError(null);
    setPrintBusy(true);
    try {
      try {
        await persistDraftForCommit();
      } catch (saveErr) {
        setCommitError(
          saveErr instanceof Error
            ? `Save failed before download: ${saveErr.message}`
            : "Save failed before download"
        );
        return;
      }
      const rxId = shell?.prescription?.id ?? prescriptionIdRef?.current;
      if (!rxId) {
        setCommitError("No prescription to download yet.");
        return;
      }
      const { blob, filename } = await fetchVerifiedPdf(rxId, { withGuides: false });
      await downloadPdfBlob(blob, filename);
    } catch (err) {
      setCommitError(
        err instanceof Error
          ? err.message
          : "Could not download prescription PDF"
      );
    } finally {
      setPrintBusy(false);
    }
  }, [fetchVerifiedPdf, persistDraftForCommit, prescriptionIdRef, shell?.prescription?.id]);

  const printRx = useCallback(async (opts: { withGuides: boolean }) => {
    if (requestRevisionIfNeeded("print")) return;
    setCommitError(null);
    setPrintBusy(true);
    try {
      const ready = opts.withGuides
        ? (usableReadyCopy() ?? (await waitForReadyCopy()))
        : null;
      if (ready) {
        setAdvanceCancelled(true);
        try {
          await printReadyCopy(ready);
          return;
        } catch {
          // Make a new one below.
        }
      }
      try {
        await persistDraftForCommit({ force: true });
      } catch (saveErr) {
        setCommitError(
          saveErr instanceof Error
            ? `Save failed before print: ${saveErr.message}`
            : "Save failed before print"
        );
        return;
      }
      const rxId = shell?.prescription?.id ?? prescriptionIdRef?.current;
      if (!rxId) {
        setCommitError("No prescription to print yet.");
        return;
      }
      setAdvanceCancelled(true);
      const { blob } = await fetchVerifiedPdf(rxId, opts);
      await printPdfObjectUrl(URL.createObjectURL(pdfBlobForObjectUrl(blob)));
    } catch (err) {
      setCommitError(
        err instanceof Error ? err.message : "Could not open the print dialog"
      );
    } finally {
      setPrintBusy(false);
    }
  }, [
    persistDraftForCommit,
    requestRevisionIfNeeded,
    setAdvanceCancelled,
    usableReadyCopy,
    waitForReadyCopy,
    fetchVerifiedPdf,
    prescriptionIdRef,
    shell?.prescription?.id,
  ]);

  const printPrescription = useCallback(
    () => printRx({ withGuides: true }),
    [printRx],
  );

  const onRevisionReasonCancel = useCallback(() => {
    pendingLeaveRef.current = null;
    setRevisionReasonOpen(false);
    setRevisionReasonError(null);
  }, []);

  const onRevisionReasonConfirm = useCallback(
    (reason: RevisionReason) => {
      void (async () => {
        setRevisionReasonBusy(true);
        setRevisionReasonError(null);
        const action = pendingLeaveRef.current ?? "finish";
        try {
          await adoptRevision(reason);
          setRevisionReasonOpen(false);
          pendingLeaveRef.current = null;
          if (action === "send") {
            await handleSaveAndSend();
          } else if (action === "print") {
            await printPrescription();
          } else {
            setPreviewOpen(false);
            setAdvanceCancelled(true);
            if (cockpitState !== "ended") onFinish?.();
          }
          if (!printAfterSendRef.current) {
            showDeliveryPromptFor(action);
          }
        } catch (err) {
          setRevisionReasonError(
            err instanceof Error ? err.message : "Could not create the next version",
          );
        } finally {
          setRevisionReasonBusy(false);
        }
      })();
    },
    [
      adoptRevision,
      cockpitState,
      handleSaveAndSend,
      onFinish,
      printPrescription,
      setAdvanceCancelled,
      showDeliveryPromptFor,
    ],
  );

  const onDeliveryPromptDismiss = useCallback(() => {
    setDeliveryPrompt(null);
  }, []);

  const onDeliveryPromptResend = useCallback(() => {
    setDeliveryPrompt(null);
    finishAfterSendRef.current = false;
    printAfterSendRef.current = false;
    void handleSaveAndSend();
  }, [handleSaveAndSend]);

  const onDeliveryPromptReprint = useCallback(() => {
    setDeliveryPrompt(null);
    // The patient already has the guides. Only the prescription has changed.
    void printRx({ withGuides: false });
  }, [printRx]);

  const onPreSendCancel = useCallback(() => {
    if (preSendWarnings) {
      emitPreSendTelemetryFor(preSendWarnings, "cancelled");
    }
    setPreSendWarnings(null);
  }, [preSendWarnings, emitPreSendTelemetryFor]);

  const onPreSendEdit = useCallback(() => {
    finishAfterSendRef.current = false;
    printAfterSendRef.current = false;
    setPreviewOpen(false);
    if (preSendWarnings) {
      emitPreSendTelemetryFor(preSendWarnings, "edited");
      const target = focusTargetFor(preSendWarnings);
      setPreSendWarnings(null);
      setTimeout(() => focusEditTarget(target), 0);
      return;
    }
    setPreSendWarnings(null);
  }, [preSendWarnings, emitPreSendTelemetryFor, focusEditTarget]);

  const onPreSendSendAnyway = useCallback(async () => {
    if (preSendWarnings) {
      emitPreSendTelemetryFor(preSendWarnings, "sent-anyway");
    }
    try {
      await performSaveAndSend();
    } finally {
      setPreSendWarnings(null);
    }
  }, [preSendWarnings, emitPreSendTelemetryFor, performSaveAndSend]);

  const register = useRegisterRxFormActions();

  const openPreviewRef = useRef(openPreview);
  openPreviewRef.current = openPreview;

  useEffect(() => {
    if (!registerActions) return;
    register({
      sendAndFinish: () => {
        openPreviewRef.current();
      },
      sending: saving,
      finishSending: saving && finishAfterSendRef.current,
      openPreview: () => {
        openPreviewRef.current();
      },
      prewarmPreview: prewarmOnIntent,
      canSend,
    });
    return () => {
      register(null);
    };
  }, [registerActions, register, saving, canSend, prewarmOnIntent]);

  return {
    canSend,
    saving,
    previewLoading,
    finishSending: saving && finishAfterSendRef.current,
    openPreview,
    prewarmOnIntent,
    sendRx,
    sendAndFinish,
    sendFinishAndPrint,
    finishVisit,
    printPrescription,
    downloadPrescription,
    canPrint,
    canFinish,
    printBusy,
    previewOpen,
    previewVM: previewWithGuides,
    guidesOnPaper: {
      guides: guidesToPrint,
      onPick: pickGuideToPrint,
      onPrintApart:
        previewVM?.letterheadPreset === "preprinted"
          ? () => void printGuidesApart()
          : undefined,
    },
    closePreview,
    preSendWarnings,
    onPreSendCancel,
    onPreSendEdit,
    onPreSendSendAnyway,
    commitError,
    commitSuccess,
    revisionReasonOpen,
    revisionReasonBusy,
    revisionReasonError,
    onRevisionReasonCancel,
    onRevisionReasonConfirm,
    deliveryPrompt,
    onDeliveryPromptDismiss,
    onDeliveryPromptResend,
    onDeliveryPromptReprint,
  };
}
