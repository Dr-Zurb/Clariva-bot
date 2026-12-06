"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getSlotPageInfo,
  getDaySlots,
  getPublicClinicDaySlots,
  getPublicClinicPageInfo,
  getPublicChatVisits,
  postPublicClinicCheckout,
  selectSlotAndPay,
  type BookingPageCatalogApi,
  type ConsultationModalityApi,
  type ChatVisitSummary,
  type DaySlotWithStatus,
  type OpdModeApi,
  type QueueDayPreview,
  type RecordingMode,
} from "@/lib/api";
import {
  formatCurrencyINR,
  formatDate,
  formatTime,
} from "@/lib/format-date";
import { formatLocalIsoDate } from "@/lib/dates";
import {
  AFTER_BOOKING_URGENCY_NOTICE,
  SCHEDULED_VISIT_NOTICE,
} from "@/lib/booking-visit-notices";
import { BOOKING_AUDIO_RECORDING_DISCLOSURE } from "@/lib/recording-audio-disclosure";
import { VOICE_BOOKING_NOTICE } from "@/lib/voice-capture/copy";
import {
  resolvePublicBookingIntake,
  resolvePublicClinicIntake,
  type PublicBookingIntakeField,
} from "@/lib/public-booking-intake";
import { ChangeVisitScreen } from "@/components/public-clinic/ChangeVisitScreen";
import { ChatContinueMenu } from "@/components/public-clinic/ChatContinueMenu";
import {
  clinicDisplayName,
  PublicClinicFrame,
} from "@/components/public-clinic/PublicClinicFrame";
import {
  bookingPagePurpose,
  bookingPageTitle,
  newVisitPath,
} from "@/lib/booking-page-purpose";

const DAYS_AHEAD = 14;

const MODALITY_LABEL: Record<ConsultationModalityApi, string> = {
  text: "Text chat",
  voice: "Voice",
  video: "Video",
};

function formatMoneyMinor(minor: number, currency: string): string {
  const main = minor / 100;
  if (currency === "INR") {
    return formatCurrencyINR(main);
  }
  return `${main.toFixed(2)} ${currency}`;
}

function enabledModalitiesForService(
  service: BookingPageCatalogApi["services"][0]
): ConsultationModalityApi[] {
  return (["text", "voice", "video"] as const).filter(
    (m) => service.modalities[m]?.enabled === true
  );
}

function formatSlotTime(iso: string, timezone: string): string {
  return formatTime(iso, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatQueueClock(iso: string, timezone: string): string {
  return formatTime(iso, {
    timeZone: timezone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateLabel(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  if (d.getTime() === today.getTime()) return "Today";
  if (d.getTime() === tomorrow.getTime()) return "Tomorrow";
  return formatDate(d, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function BookPageContent({ slug }: { slug?: string }) {
  const searchParams = useSearchParams();
  const isSlug = Boolean(slug?.trim());
  const token = isSlug ? "" : (searchParams?.get("token") ?? "");
  const conversationToken = isSlug ? (searchParams?.get("c")?.trim() ?? "") : "";
  const purpose = bookingPagePurpose(searchParams?.get("for"));
  const newVisitHref = newVisitPath(
    isSlug && slug?.trim() ? `/d/${slug.trim()}` : "/book",
    searchParams?.toString() ?? ""
  );

  const [practiceName, setPracticeName] = useState<string>("");
  const [clinicAddress, setClinicAddress] = useState<string>("");
  const [specialty, setSpecialty] = useState<string>("");
  const [mode, setMode] = useState<"book" | "reschedule">("book");
  const [opdMode, setOpdMode] = useState<OpdModeApi>("slot");
  // browser-recording bvr-06: the recording line shows only when the
  // server says consults are recorded. Nothing until it answers.
  const [recordingMode, setRecordingMode] = useState<RecordingMode | null>(null);
  const [dayModes, setDayModes] = useState<Record<string, OpdModeApi>>({});
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [chatVisits, setChatVisits] = useState<ChatVisitSummary[]>([]);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<DaySlotWithStatus[]>([]);
  const [queueDay, setQueueDay] = useState<QueueDayPreview | null>(null);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [slotsLoading, setSlotsLoading] = useState(false);
  const slotsRequestRef = useRef(0);
  const [selectedSlot, setSelectedSlot] = useState<DaySlotWithStatus | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [queueSuccess, setQueueSuccess] = useState<{
    tokenNumber: number;
    redirectUrl: string;
  } | null>(null);

  const [serviceCatalog, setServiceCatalog] = useState<BookingPageCatalogApi | null>(
    null
  );
  const [selectedServiceKey, setSelectedServiceKey] = useState<string | null>(
    null
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    null
  );
  const [selectedModality, setSelectedModality] =
    useState<ConsultationModalityApi | null>(null);
  /** ARM-09: visit type fixed in chat — disable switching to another catalog row. */
  const [servicePickerLocked, setServicePickerLocked] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientSex, setPatientSex] = useState("");
  const [reasonForVisit, setReasonForVisit] = useState("");
  const [consentGranted, setConsentGranted] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [scheduledVisitAccepted, setScheduledVisitAccepted] = useState(false);
  const [intakeFieldError, setIntakeFieldError] = useState<{
    field: PublicBookingIntakeField;
    message: string;
  } | null>(null);

  const dateOptions = useMemo(() => {
    const options: string[] = [];
    const today = new Date();
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      options.push(formatLocalIsoDate(d));
    }
    return options;
  }, []);

  useEffect(() => {
    if (!isSlug && (!token || token.trim() === "")) {
      setPageError("Invalid or expired link. Please start from the chat.");
      setPageLoading(false);
      return;
    }
    if (isSlug && !slug?.trim()) {
      setPageError("This booking page was not found.");
      setPageLoading(false);
      return;
    }

    let cancelled = false;
    setPageError(null);
    setPageLoading(true);

    const loadPage = isSlug
      ? getPublicClinicPageInfo(slug!.trim())
      : getSlotPageInfo(token);
    const loadVisits =
      isSlug && purpose === "change" && conversationToken
        ? getPublicChatVisits(slug!.trim(), conversationToken).catch(() => ({
            data: { visits: [] as ChatVisitSummary[] },
          }))
        : Promise.resolve({ data: { visits: [] as ChatVisitSummary[] } });

    Promise.all([loadPage, loadVisits])
      .then(([res, visitsRes]) => {
        if (cancelled) return;
        setChatVisits(visitsRes.data.visits ?? []);
        if ("timezone" in res.data && res.data.timezone) setTimezone(res.data.timezone);
        setPracticeName(res.data.practiceName || "Book Appointment");
        setClinicAddress(
          "clinicAddress" in res.data && typeof res.data.clinicAddress === "string"
            ? res.data.clinicAddress
            : ""
        );
        setSpecialty(
          "specialty" in res.data && typeof res.data.specialty === "string" ? res.data.specialty : ""
        );
        setMode(res.data.mode ?? "book");
        setOpdMode(res.data.opdMode ?? "slot");
        setRecordingMode(res.data.recordingMode ?? null);
        if ("dayModes" in res.data && res.data.dayModes) {
          setDayModes(res.data.dayModes);
        }

        if (res.data.bookingAllowed === false) {
          const why = res.data.bookingBlockedReason;
          const msg =
            why === "doctor_not_verified"
              ? "This clinic is not yet accepting bookings. Please try again later."
              : why === "staff_review_pending"
                ? "Your visit type is still being confirmed by the clinic. Please return to your chat thread — we’ll send you a link when you can schedule and pay."
                : why === "service_selection_not_finalized"
                  ? "Please finish confirming your visit type in chat with the clinic before choosing a time here."
                  : "This scheduling link is not ready yet. Please return to the chat for the next step.";
          setPageError(msg);
          setPageLoading(false);
          return;
        }

        const sc = res.data.serviceCatalog ?? null;
        setServiceCatalog(sc);

        const tokenInfo = "conversationId" in res.data ? res.data : null;
        const locked = tokenInfo?.servicePickerLocked === true;
        setServicePickerLocked(locked);

        const sugKey = tokenInfo?.suggestedCatalogServiceKey?.trim().toLowerCase();
        const sugId = tokenInfo?.suggestedCatalogServiceId?.trim();
        const sugMod = tokenInfo?.suggestedConsultationModality;

        if (sc && (sugKey || sugId)) {
          const svc = sc.services.find(
            (s) =>
              s.service_key.toLowerCase() === sugKey ||
              (Boolean(sugId) && s.service_id === sugId)
          );
          if (svc) {
            setSelectedServiceKey(svc.service_key);
            setSelectedServiceId(svc.service_id);
            const enabled = enabledModalitiesForService(svc);
            if (sugMod && enabled.includes(sugMod)) {
              setSelectedModality(sugMod);
            } else if (enabled.length === 1) {
              setSelectedModality(enabled[0]!);
            } else {
              setSelectedModality(null);
            }
          } else if (sc.services.length === 1) {
            setSelectedServiceKey(sc.services[0]!.service_key);
            setSelectedServiceId(sc.services[0]!.service_id);
            setSelectedModality(null);
          } else {
            setSelectedServiceKey(null);
            setSelectedServiceId(null);
            setSelectedModality(null);
            setServicePickerLocked(false);
          }
        } else if (sc && sc.services.length === 1) {
          setSelectedServiceKey(sc.services[0]!.service_key);
          setSelectedServiceId(sc.services[0]!.service_id);
          setSelectedModality(null);
        } else {
          setSelectedServiceKey(null);
          setSelectedServiceId(null);
          setSelectedModality(null);
        }

        setPageLoading(false);
        setSelectedDate(dateOptions[0] ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isSlug && err?.status === 404) {
          setPageError("This booking page was not found.");
        } else if (isSlug) {
          setPageError("Something went wrong. Please try again.");
        } else {
          setPageError(
            err?.status === 401
              ? "Invalid or expired link. Please start from the chat."
              : "Something went wrong. Please try again or return to the chat."
          );
        }
        setPageLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, dateOptions, isSlug, slug, purpose, conversationToken]);

  useEffect(() => {
    if (!serviceCatalog || !selectedServiceKey) {
      return;
    }
    const svc = serviceCatalog.services.find(
      (s) => s.service_key === selectedServiceKey
    );
    if (!svc) {
      return;
    }
    const enabled = enabledModalitiesForService(svc);
    if (enabled.length === 1) {
      setSelectedModality(enabled[0]!);
    } else {
      setSelectedModality((prev) =>
        prev && enabled.includes(prev) ? prev : null
      );
    }
  }, [serviceCatalog, selectedServiceKey]);

  const fetchSlots = useCallback(
    (date: string) => {
      if (!isSlug && !token) return;
      if (isSlug && !slug?.trim()) return;
      const requestId = ++slotsRequestRef.current;
      setSlotsLoading(true);
      setSlots([]);
      setQueueDay(null);
      setSelectedSlot(null);
      const visit = selectedModality ?? undefined;
      const loadSlots = isSlug
        ? getPublicClinicDaySlots(slug!.trim(), date, visit)
        : getDaySlots(token, date, visit);
      loadSlots
        .then((res) => {
          if (requestId !== slotsRequestRef.current) return;
          setSlots(res.data.slots);
          setQueueDay(res.data.queue ?? null);
          setTimezone(res.data.timezone);
          if (res.data.opdMode) {
            setOpdMode(res.data.opdMode);
            setDayModes((current) => ({ ...current, [date]: res.data.opdMode! }));
          }
        })
        .catch(() => {
          if (requestId !== slotsRequestRef.current) return;
          setSlots([]);
          setQueueDay(null);
        })
        .finally(() => {
          if (requestId !== slotsRequestRef.current) return;
          setSlotsLoading(false);
        });
    },
    [token, isSlug, slug, selectedModality]
  );

  useEffect(() => {
    if (selectedDate && (token || isSlug)) {
      fetchSlots(selectedDate);
    }
  }, [selectedDate, token, isSlug, fetchSlots]);

  const selectedDayMode: OpdModeApi =
    (selectedDate && dayModes[selectedDate]) || opdMode;

  /** Queue + booking: first available slot on the chosen day backs the join request. */
  useEffect(() => {
    if (selectedDayMode !== "queue" || mode !== "book" || slotsLoading) return;
    const first = slots.find((s) => s.status === "available");
    setSelectedSlot(first ?? null);
  }, [selectedDayMode, mode, slots, slotsLoading]);

  const catalogPickComplete = useMemo(() => {
    if (!serviceCatalog || mode !== "book") {
      return true;
    }
    return Boolean(selectedServiceKey && selectedServiceId && selectedModality);
  }, [serviceCatalog, mode, selectedServiceKey, selectedServiceId, selectedModality]);

  const intakeDraft = useMemo(
    () => ({
      patientName,
      patientPhone,
      reasonForVisit,
      consentGranted,
      patientAge,
      patientSex,
    }),
    [patientName, patientPhone, reasonForVisit, consentGranted, patientAge, patientSex]
  );
  const intakeReady =
    mode !== "book" ||
    (isSlug
      ? resolvePublicClinicIntake(intakeDraft).ok
      : resolvePublicBookingIntake(intakeDraft).ok);
  const visitTermsReady = mode !== "book" || scheduledVisitAccepted;

  const handleSave = useCallback(async () => {
    if (!selectedSlot || saving || !catalogPickComplete) return;
    if (mode === "book" && !scheduledVisitAccepted) return;
    if (!isSlug && !token) return;
    if (isSlug && !slug?.trim()) return;
    let resolvedIntake: ReturnType<typeof resolvePublicBookingIntake> | null =
      null;
    let clinicIntake: ReturnType<typeof resolvePublicClinicIntake> | null = null;
    if (mode === "book" && isSlug) {
      clinicIntake = resolvePublicClinicIntake(intakeDraft);
      if (!clinicIntake.ok) {
        setIntakeFieldError({
          field: clinicIntake.field,
          message: clinicIntake.message,
        });
        return;
      }
      setIntakeFieldError(null);
    } else if (mode === "book") {
      resolvedIntake = resolvePublicBookingIntake(intakeDraft);
      if (!resolvedIntake.ok) {
        setIntakeFieldError({
          field: resolvedIntake.field,
          message: resolvedIntake.message,
        });
        return;
      }
      setIntakeFieldError(null);
    }
    setSaving(true);
    setSaveError(null);
    try {
      const catalogPayload =
        serviceCatalog && mode === "book"
          ? {
              catalogServiceKey: selectedServiceKey ?? undefined,
              catalogServiceId: selectedServiceId ?? undefined,
              consultationModality: selectedModality ?? undefined,
            }
          : undefined;
      if (isSlug) {
        if (!clinicIntake?.ok) return;
        const res = await postPublicClinicCheckout({
          slug: slug!.trim(),
          slotStart: selectedSlot.start,
          patientName: clinicIntake.value.patientName,
          patientPhone: clinicIntake.value.patientPhone,
          patientAge: clinicIntake.value.patientAge,
          patientSex: clinicIntake.value.patientSex,
          reasonForVisit: clinicIntake.value.reasonForVisit,
          consentGranted: true,
          ...(patientPhone.trim() ? { whatsappOptIn } : {}),
          ...catalogPayload,
          ...(conversationToken ? { conversationToken } : {}),
        });
        const { paymentUrl, redirectUrl, tokenNumber, opdMode: resMode, prepPath } = res.data;
        if (prepPath?.startsWith("/book/prep?t=")) {
          sessionStorage.setItem("clinicPrepPath", prepPath);
        }
        if (paymentUrl) {
          window.location.href = paymentUrl;
          return;
        }
        if ((resMode ?? opdMode) === "queue" && tokenNumber != null) {
          setQueueSuccess({ tokenNumber, redirectUrl });
          return;
        }
        window.location.href = "/book/success";
        return;
      }
      const res = await selectSlotAndPay(
        token,
        selectedSlot.start,
        catalogPayload,
        resolvedIntake?.ok ? resolvedIntake.value : undefined
      );
      const { paymentUrl, redirectUrl, tokenNumber, opdMode: resMode } =
        res.data;

      if (paymentUrl) {
        window.location.href = paymentUrl;
        return;
      }
      if (
        (resMode ?? opdMode) === "queue" &&
        tokenNumber != null &&
        mode === "book"
      ) {
        setQueueSuccess({ tokenNumber, redirectUrl });
        return;
      }
      window.location.href = redirectUrl;
    } catch (err) {
      const e = err as Error & { status?: number; code?: string };
      const status = e.status;
      const msg = e.message?.trim();
      if ((status === 409 || status === 400) && msg) {
        setSaveError(msg);
      } else {
        setSaveError(
          status === 409
            ? "This time was just taken. Please pick another."
            : isSlug
          ? "Something went wrong. Please try again."
          : "Something went wrong. Please try again or return to the chat."
        );
      }
    } finally {
      setSaving(false);
    }
  }, [
    selectedSlot,
    token,
    isSlug,
    slug,
    conversationToken,
    saving,
    opdMode,
    mode,
    catalogPickComplete,
    serviceCatalog,
    selectedServiceKey,
    selectedServiceId,
    selectedModality,
    intakeDraft,
    scheduledVisitAccepted,
  ]);

  const availableCount = slots.filter((s) => s.status === "available").length;
  const isQueueBook = selectedDayMode === "queue" && mode === "book";

  if (pageLoading) {
    return (
      <PublicClinicFrame width="md">
        <p className="text-center text-sm text-muted-foreground">Loading…</p>
      </PublicClinicFrame>
    );
  }

  if (pageError) {
    return (
      <PublicClinicFrame width="md">
        <p className="text-center text-sm font-medium text-red-800">{pageError}</p>
      </PublicClinicFrame>
    );
  }

  if (
    isSlug &&
    slug?.trim() &&
    !(searchParams?.get("for") ?? "").trim() &&
    mode !== "reschedule"
  ) {
    return (
      <ChatContinueMenu
        practiceName={practiceName}
        slug={slug.trim()}
        code={conversationToken}
        clinicAddress={clinicAddress}
        specialty={specialty}
      />
    );
  }

  if (purpose === "change" && mode !== "reschedule") {
    return (
      <ChangeVisitScreen
        practiceName={practiceName}
        newVisitHref={newVisitHref}
        timezone={timezone}
        visits={chatVisits}
      />
    );
  }

  const clinic = clinicDisplayName(practiceName);

  if (queueSuccess) {
    return (
      <PublicClinicFrame width="md">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            You&apos;re in the queue
          </h1>
          <p className="mt-3 text-sm text-gray-700">
            Your consultation token is{" "}
            <span className="font-semibold text-gray-900">
              #{queueSuccess.tokenNumber}
            </span>
            . Wait times are approximate (around order of arrival, not a fixed
            clock time).
          </p>
          <p className="mt-4 text-sm text-gray-700">{AFTER_BOOKING_URGENCY_NOTICE}</p>
          <button
            type="button"
            className="mt-6 w-full rounded-lg bg-primary px-4 py-3 text-base font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            onClick={() => {
              window.location.href = isSlug ? "/book/success" : queueSuccess.redirectUrl;
            }}
          >
            {isSlug ? "Continue" : "Continue to Instagram"}
          </button>
        </div>
      </PublicClinicFrame>
    );
  }

  return (
    <PublicClinicFrame align="start" width="md">
      <div>
        {mode !== "reschedule" && clinic ? (
          <p className="text-sm font-medium text-[hsl(var(--halo-navy))]">{clinic}</p>
        ) : null}
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
          {bookingPageTitle(purpose, mode === "reschedule")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {mode === "reschedule"
            ? opdMode === "queue"
              ? "Pick a new day for your visit. You’ll keep a place in the queue for that session day."
              : "Select a new date and time for your appointment."
            : isQueueBook
              ? "This day is a queue. Join it and you get a token number. Wait times are approximate."
              : "This day is by time. Pick a time for your visit."}
        </p>
        <p className="mt-3 text-sm text-gray-700">{SCHEDULED_VISIT_NOTICE}</p>
        {isSlug && clinicAddress.trim() ? (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Clinic address
            </p>
            <p className="mt-1 text-sm leading-6 text-foreground">{clinicAddress.trim()}</p>
          </div>
        ) : null}

        {serviceCatalog && mode === "book" && serviceCatalog.services.length > 0 && (
          <section className="mt-6 space-y-4" aria-labelledby="svc-heading">
            <h2 id="svc-heading" className="text-sm font-medium text-gray-700">
              Consultation type
            </h2>
            {servicePickerLocked &&
              selectedServiceKey &&
              serviceCatalog.services.length > 1 && (
              <p className="rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-900">
                Your visit type was confirmed in chat as{" "}
                <span className="font-medium">
                  {serviceCatalog.services.find((x) => x.service_key === selectedServiceKey)
                    ?.label ?? selectedServiceKey}
                </span>
                . Other consultation types are not shown here so scheduling matches what the clinic set up.
              </p>
            )}
            {serviceCatalog.services.length > 1 &&
              !(servicePickerLocked && selectedServiceKey) && (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-gray-500">Service</span>
                <div className="flex flex-wrap gap-2">
                  {serviceCatalog.services.map((s) => (
                    <button
                      key={s.service_id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceKey(s.service_key);
                        setSelectedServiceId(s.service_id);
                        setSelectedModality(null);
                      }}
                      className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        selectedServiceKey === s.service_key
                          ? "bg-blue-600 text-white"
                          : "bg-white text-gray-800 shadow-sm ring-1 ring-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selectedServiceKey &&
              (() => {
                const svc = serviceCatalog.services.find(
                  (s) => s.service_key === selectedServiceKey
                );
                if (!svc) return null;
                const enabled = enabledModalitiesForService(svc);
                if (enabled.length <= 1) {
                  return (
                    <p className="text-xs text-gray-600">
                      Price:{" "}
                      {enabled[0]
                        ? formatMoneyMinor(
                            svc.modalities[enabled[0]]!.price_minor,
                            serviceCatalog.feeCurrency
                          )
                        : "—"}
                    </p>
                  );
                }
                return (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-gray-500">
                      How would you like to consult?
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {enabled.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setSelectedModality(m)}
                          className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                            selectedModality === m
                              ? "bg-blue-600 text-white"
                              : "bg-white text-gray-800 shadow-sm ring-1 ring-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          {MODALITY_LABEL[m]} —{" "}
                          {formatMoneyMinor(
                            svc.modalities[m]!.price_minor,
                            serviceCatalog.feeCurrency
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
          </section>
        )}

        {/* Date picker */}
        <section className="mt-6" aria-labelledby="date-heading">
          <h2 id="date-heading" className="text-sm font-medium text-gray-700">
            {isSlug ? "Next opening" : "Select a date"}
          </h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {dateOptions.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  selectedDate === d
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-700 shadow-sm ring-1 ring-gray-200 hover:bg-gray-50"
                }`}
              >
                <span className="block">{formatDateLabel(d)}</span>
                {dayModes[d] ? (
                  <span
                    className={`mt-0.5 block text-[11px] font-normal ${
                      selectedDate === d ? "text-white/80" : "text-gray-500"
                    }`}
                  >
                    {dayModes[d] === "queue" ? "Queue" : "Time"}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </section>

        {/* Slot grid (slot mode, or reschedule in queue) */}
        <section className="mt-6" aria-labelledby="time-heading">
          <h2 id="time-heading" className="text-sm font-medium text-gray-700">
            {isQueueBook ? "Queue for this day" : "Pick a time"}
          </h2>

          {slotsLoading ? (
            <p className="mt-3 text-sm text-gray-500">Loading…</p>
          ) : isQueueBook && queueDay && queueDay.windows.length > 0 ? (
            <div className="mt-3 space-y-2 text-sm text-gray-700">
              <p>
                Doctor is available{" "}
                {queueDay.windows
                  .map(
                    (window) =>
                      `${formatQueueClock(window.start, timezone)}–${formatQueueClock(window.end, timezone)}`
                  )
                  .join(", ")}
                .
              </p>
              <p>Your token would be {queueDay.nextToken}.</p>
              <p>
                Average visit is {Math.round(queueDay.avgMinutes)} min. Expected around{" "}
                {formatQueueClock(queueDay.expectedAt, timezone)}.
              </p>
              {availableCount === 0 ? <p>This visit is not open in that queue.</p> : null}
            </div>
          ) : slots.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">
              {isQueueBook
                ? "No openings left on this day. Try another date."
                : "No times on this day. Try another date."}
            </p>
          ) : isQueueBook ? (
            <p className="mt-3 text-sm text-gray-600">
              You’re joining the queue for this day. Tap Continue to confirm.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {slots.map((slot) => {
                const isAvailable = slot.status === "available";
                const isSelected = selectedSlot?.start === slot.start;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() =>
                      isAvailable && setSelectedSlot(isSelected ? null : slot)
                    }
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      !isAvailable
                        ? "cursor-not-allowed bg-gray-100 text-gray-400 line-through"
                        : isSelected
                          ? "bg-blue-600 text-white ring-2 ring-blue-500 ring-offset-2"
                          : "bg-white text-gray-700 shadow-sm ring-1 ring-gray-200 hover:bg-blue-50 hover:ring-blue-300"
                    }`}
                  >
                    {formatSlotTime(slot.start, timezone)}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {mode === "book" ? (
          <section className="mt-6 space-y-4" aria-labelledby="intake-heading">
            <h2 id="intake-heading" className="text-sm font-medium text-gray-700">
              Your details
            </h2>
            <div>
              <label htmlFor="book-name" className="text-xs text-gray-500">
                Full name
              </label>
              <input
                id="book-name"
                type="text"
                name="name"
                autoComplete="name"
                maxLength={200}
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (intakeFieldError?.field === "patientName") {
                    setIntakeFieldError(null);
                  }
                }}
                aria-invalid={intakeFieldError?.field === "patientName"}
                aria-describedby={
                  intakeFieldError?.field === "patientName"
                    ? "book-name-error"
                    : undefined
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {intakeFieldError?.field === "patientName" ? (
                <p id="book-name-error" className="mt-1 text-xs text-red-600" role="alert">
                  {intakeFieldError.message}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="book-phone" className="text-xs text-gray-500">
                Phone
              </label>
              <input
                id="book-phone"
                type="tel"
                name="tel"
                autoComplete="tel"
                inputMode="tel"
                value={patientPhone}
                onChange={(e) => {
                  setPatientPhone(e.target.value);
                  if (intakeFieldError?.field === "patientPhone") {
                    setIntakeFieldError(null);
                  }
                }}
                aria-invalid={intakeFieldError?.field === "patientPhone"}
                aria-describedby={
                  intakeFieldError?.field === "patientPhone"
                    ? "book-phone-error"
                    : undefined
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {intakeFieldError?.field === "patientPhone" ? (
                <p id="book-phone-error" className="mt-1 text-xs text-red-600" role="alert">
                  {intakeFieldError.message}
                </p>
              ) : null}
            </div>
            {isSlug ? (
              <>
                <div>
                  <label htmlFor="book-age" className="text-xs text-gray-500">
                    Age
                  </label>
                  <input
                    id="book-age"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={patientAge}
                    onChange={(e) => {
                      setPatientAge(e.target.value);
                      if (intakeFieldError?.field === "patientAge") {
                        setIntakeFieldError(null);
                      }
                    }}
                    aria-invalid={intakeFieldError?.field === "patientAge"}
                    className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {intakeFieldError?.field === "patientAge" ? (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {intakeFieldError.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label htmlFor="book-sex" className="text-xs text-gray-500">
                    Sex
                  </label>
                  <select
                    id="book-sex"
                    value={patientSex}
                    onChange={(e) => {
                      setPatientSex(e.target.value);
                      if (intakeFieldError?.field === "patientSex") {
                        setIntakeFieldError(null);
                      }
                    }}
                    aria-invalid={intakeFieldError?.field === "patientSex"}
                    className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                  {intakeFieldError?.field === "patientSex" ? (
                    <p className="mt-1 text-xs text-red-600" role="alert">
                      {intakeFieldError.message}
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}
            <div>
              <label htmlFor="book-reason" className="text-xs text-gray-500">
                Reason for visit
              </label>
              <textarea
                id="book-reason"
                name="reason"
                rows={3}
                maxLength={500}
                value={reasonForVisit}
                onChange={(e) => {
                  setReasonForVisit(e.target.value);
                  if (intakeFieldError?.field === "reasonForVisit") {
                    setIntakeFieldError(null);
                  }
                }}
                aria-invalid={intakeFieldError?.field === "reasonForVisit"}
                aria-describedby={
                  intakeFieldError?.field === "reasonForVisit"
                    ? "book-reason-error"
                    : undefined
                }
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {intakeFieldError?.field === "reasonForVisit" ? (
                <p id="book-reason-error" className="mt-1 text-xs text-red-600" role="alert">
                  {intakeFieldError.message}
                </p>
              ) : null}
            </div>
            <p className="text-xs text-gray-500">
              If you pay online, the money goes to this clinic — not Axolem.
              Doctor cancellations, emergencies, and platform failures are
              refunded in full. A missed visit is not refunded.
            </p>
            {recordingMode === "twilio" ? (
              <p className="text-xs text-gray-500">
                {BOOKING_AUDIO_RECORDING_DISCLOSURE}
              </p>
            ) : recordingMode === "browser" ? (
              // browser-recording bvr-11 §3.1: a notice only; the patient is asked before the consult.
              <div className="space-y-1 text-xs text-gray-500" data-testid="voice-booking-notice">
                <p>{VOICE_BOOKING_NOTICE.en}</p>
                <p lang="hi">{VOICE_BOOKING_NOTICE.hi}</p>
              </div>
            ) : null}
            <div className="flex items-start gap-2">
              <input
                id="book-consent"
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => {
                  setConsentGranted(e.target.checked);
                  if (intakeFieldError?.field === "consentGranted") {
                    setIntakeFieldError(null);
                  }
                }}
                aria-invalid={intakeFieldError?.field === "consentGranted"}
                aria-describedby={
                  intakeFieldError?.field === "consentGranted"
                    ? "book-consent-error"
                    : "book-consent-help"
                }
                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
              />
              <label htmlFor="book-consent" className="text-xs text-gray-700">
                {isSlug
                  ? "I agree that this clinic may store my name, age, sex, phone number, and reason for visit to complete this booking. "
                  : "I agree that this clinic may store my name, phone number, and reason for visit to complete this booking. "}
                <Link
                  href="/privacy"
                  className="text-blue-700 underline underline-offset-2 hover:text-blue-800"
                >
                  Privacy notice
                </Link>
              </label>
            </div>
            {patientPhone.trim() ? (
              <div className="flex items-start gap-2">
                <input
                  id="book-whatsapp"
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
                />
                <label htmlFor="book-whatsapp" className="text-xs text-gray-700">
                  Send my visit updates and prescription on WhatsApp to this number.
                  <span className="mt-1 block text-gray-500">
                    From Halo Aid&apos;s WhatsApp number for this clinic. Reply STOP anytime.
                  </span>
                </label>
              </div>
            ) : null}
            <p id="book-consent-help" className="sr-only">
              Consent is required before you can continue.
            </p>
            {intakeFieldError?.field === "consentGranted" ? (
              <p id="book-consent-error" className="text-xs text-red-600" role="alert">
                {intakeFieldError.message}
              </p>
            ) : null}
          </section>
        ) : null}

        {mode === "book" ? (
          <div className="mt-6 flex items-start gap-2">
            <input
              id="book-visit-terms"
              type="checkbox"
              checked={scheduledVisitAccepted}
              onChange={(e) => setScheduledVisitAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
            />
            <label htmlFor="book-visit-terms" className="text-xs text-gray-700">
              I understand this booking is for a scheduled visit, not emergency
              care, and I agree to the{" "}
              <Link
                href="/terms"
                className="text-blue-700 underline underline-offset-2 hover:text-blue-800"
              >
                Terms of Service
              </Link>
              .
            </label>
          </div>
        ) : null}

        {/* Save button */}
        <div className="mt-6">
          <button
            type="button"
            onClick={handleSave}
            disabled={
              !selectedSlot ||
              saving ||
              availableCount === 0 ||
              !catalogPickComplete ||
              !intakeReady ||
              !visitTermsReady
            }
            className="w-full rounded-lg bg-primary px-4 py-3 text-base font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "Processing…"
              : mode === "reschedule"
                ? "Reschedule"
                : isQueueBook
                  ? "Join queue"
                  : "Continue to payment"}
          </button>
          {saveError && (
            <p className="mt-2 text-center text-sm text-red-600">
              {saveError}
            </p>
          )}
        </div>
      </div>
    </PublicClinicFrame>
  );
}

export function PublicClinicBookPage({ slug }: { slug: string }) {
  return (
    <Suspense
      fallback={
        <PublicClinicFrame width="md">
          <p className="text-center text-sm text-muted-foreground">Loading…</p>
        </PublicClinicFrame>
      }
    >
      <BookPageContent slug={slug} />
    </Suspense>
  );
}

export default function BookPage() {
  return (
    <Suspense
      fallback={
        <PublicClinicFrame width="md">
          <p className="text-center text-sm text-muted-foreground">Loading…</p>
        </PublicClinicFrame>
      }
    >
      <BookPageContent />
    </Suspense>
  );
}
