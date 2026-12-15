"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { useRxForm, type Complaint } from "@/components/cockpit/rx/RxFormContext";
import { ComplaintCard } from "@/components/cockpit/rx/subjective/ComplaintCard";
import { CollapsibleContainer } from "@/components/ui/CollapsibleContainer";
import {
  resolveSubjectiveSectionIcon,
  sectionHeaderIcon,
} from "@/components/cockpit/rx/sections/section-chrome";
import { usePersistedOpenId } from "@/lib/cockpit/use-persisted-entry-open";
import { SectionReorderLeadingAction } from "@/components/cockpit/rx/subjective/SortableSectionShell";
import { ComplaintCaptureBar } from "@/components/cockpit/rx/subjective/ComplaintCaptureBar";
import { TemplateNoticeLine } from "@/components/cockpit/rx/templates/TemplateNoticeLine";
import { useAddFromTemplate } from "@/hooks/useAddFromTemplate";
import { countTemplateUse } from "@/hooks/useSectionTemplates";
import { addScopedTemplate } from "@/lib/cockpit/apply-subjective-template";
import type { DoctorRxTemplate } from "@/types/rx-template";
import {
  aiDetailsToAdd,
  captureAiComplaints,
  captureChanges,
  captureComplaints,
  type CaptureResult,
  type ComplaintCapturePayload,
} from "@/lib/cockpit/complaint-capture";
import {
  MAIN_COMPLAINT_DRAG_MIME,
  reorderInsertAfterIndex,
  reorderInsertBeforeIndex,
  resolveMainComplaintDropIntent,
  type MainComplaintDropIntent,
} from "@/lib/cockpit/complaint-drag";
import {
  formatDemoteComplaintError,
  getDemoteComplaintError,
} from "@/lib/cockpit/complaint-tree";
import {
  CHIEF_COMPLAINTS_SECTION_ID,
  scrollComplaintCaptureIntoView,
  scrollComplaintCardIntoView,
  type ComplaintCollapseSource,
} from "@/lib/cockpit/complaint-card-scroll";
import { COLLAPSE_CLOSE_MS } from "@/lib/cockpit/collapse-scroll";
import { resolveComplaintAttributeFields } from "@/lib/cockpit/complaint-schema";
import { followTitle } from "@/lib/cockpit/complaint-title-details";
import {
  parseComplaintWithAI,
  type AiParsedComplaint,
} from "@/lib/api/complaint-parse";
import {
  AiRefineProposal,
  type AiRefineStatus,
} from "@/components/cockpit/rx/subjective/AiRefineProposal";
import { SubjectiveSectionTemplateButton } from "@/components/cockpit/rx/subjective/SubjectiveSectionTemplateButton";
import { SubjectiveOtherPhotosStrip } from "@/components/cockpit/rx/subjective/SubjectiveOtherPhotosStrip";
import { otherNameFromAi } from "@/lib/cockpit/visit-parse-apply";
import { LastVisitComplaintsStrip } from "@/components/cockpit/rx/last-visit/LastVisitComplaintsStrip";

export interface ComplaintListProps {
  disabled?: boolean;
  sectionOpen?: boolean;
  onSectionOpenChange?: (open: boolean) => void;
}

function nextInstanceIds(count: number, start: number): string[] {
  return Array.from({ length: count }, (_, i) => `complaint-${start + i}`);
}

interface DropTargetState {
  index: number;
  intent: MainComplaintDropIntent;
}

export function ComplaintList({
  disabled = false,
  sectionOpen,
  onSectionOpenChange,
}: ComplaintListProps) {
  const { appointmentId, state, dispatch, token } = useRxForm();
  const { complaints } = state.fields;

  const [instanceIds, setInstanceIds] = useState<string[]>(() =>
    complaints.map((c) => c.id)
  );
  const [activeInstanceId, setActiveInstanceId] = usePersistedOpenId(
    appointmentId,
    "complaints"
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTargetState | null>(null);
  const [demoteError, setDemoteError] = useState<string | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const instanceSeqRef = useRef(instanceIds.length);
  const collapseSourceRef = useRef<ComplaintCollapseSource | null>(null);
  const prevActiveInstanceIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (complaints.length > instanceIds.length) {
      const added = complaints.length - instanceIds.length;
      const newIds = nextInstanceIds(added, instanceSeqRef.current);
      instanceSeqRef.current += added;
      // Prepend — matches newest-first complaint order from addComplaintToTree.
      setInstanceIds((prev) => [...newIds, ...prev]);
    } else if (complaints.length < instanceIds.length) {
      setInstanceIds((prev) => prev.slice(0, complaints.length));
    }
  }, [complaints.length, instanceIds.length]);

  // A new card is drawn once before the effect above gives it an id. It gets the
  // same id here, or an older card lends its own and stays on screen twice.
  const waiting = Math.max(0, complaints.length - instanceIds.length);
  const rowIds = [
    ...nextInstanceIds(waiting, instanceSeqRef.current),
    ...instanceIds,
  ];

  useLayoutEffect(() => {
    const prev = prevActiveInstanceIdRef.current;
    prevActiveInstanceIdRef.current = activeInstanceId;

    if (activeInstanceId) {
      // Accordion switch: wait for the previous card's close fold before gliding
      // the new card to the top so the landing is measured post-collapse.
      const switched = Boolean(prev && prev !== activeInstanceId);
      const delayMs = switched ? COLLAPSE_CLOSE_MS : 0;
      const instanceId = activeInstanceId;
      const timer = window.setTimeout(() => {
        scrollComplaintCardIntoView(instanceId);
      }, delayMs);
      return () => window.clearTimeout(timer);
    }

    // Deliberate collapse (header / lip / Escape) → settle the capture bar back
    // into view *concurrently* with the body fold (live re-measurement tracks the
    // shrinking card), so close reads as one motion instead of fold-then-scroll.
    // The header is unified now (no mid-close swap), so there's nothing to race.
    // Blur-collapse (doc clicked Family history, etc.) → leave them there.
    if (prev && collapseSourceRef.current === "explicit") {
      collapseSourceRef.current = null;
      scrollComplaintCaptureIntoView();
      return;
    }
    collapseSourceRef.current = null;
  }, [activeInstanceId]);

  const clearDragState = useCallback(() => {
    dragIndexRef.current = null;
    setDragIndex(null);
    setDropTarget(null);
  }, []);

  // ── subj-14: opt-in AI refine on an already-added card ──
  const [aiStatus, setAiStatus] = useState<AiRefineStatus | "idle">("idle");
  const [aiComplaints, setAiComplaints] = useState<AiParsedComplaint[]>([]);
  const [refiningInstanceId, setRefiningInstanceId] = useState<string | null>(
    null
  );
  const [cardApplied, setCardApplied] = useState(false);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => () => aiAbortRef.current?.abort(), []);

  const [captureNote, setCaptureNote] = useState<string | null>(null);

  /** Put it in the note. When nothing is new, open the card that already says it. */
  const applyCapture = useCallback(
    (result: CaptureResult) => {
      captureChanges(result).forEach((change) => dispatch(change));
      const [existing] = result.matched;
      if (existing && result.added.length === 0) {
        setActiveInstanceId(instanceIds[existing.index]!);
      }
    },
    [instanceIds, dispatch, setActiveInstanceId]
  );

  const resetAiPanel = useCallback(() => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setRefiningInstanceId(null);
    setCardApplied(false);
    setAiStatus("idle");
    setAiComplaints([]);
  }, []);

  const refiningIndex = refiningInstanceId
    ? instanceIds.indexOf(refiningInstanceId)
    : -1;
  const refiningComplaint =
    refiningIndex >= 0 ? complaints[refiningIndex] : undefined;
  const otherName =
    refiningComplaint && aiComplaints[0]
      ? otherNameFromAi(refiningComplaint, aiComplaints[0])
      : null;

  const runAiParse = useCallback(
    (text: string, instanceId: string, category?: Complaint["category"]) => {
      const trimmed = text.trim();
      if (!trimmed || !token || disabled) return;

      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;
      setRefiningInstanceId(instanceId);
      setCardApplied(false);
      setAiStatus("loading");
      setAiComplaints([]);

      const fieldSpec = resolveComplaintAttributeFields({
        complaintName: trimmed,
        category,
      }).filter((f) => f.type !== "painscale" && f.type !== "temperature");

      parseComplaintWithAI(token, {
        text: trimmed,
        fieldSpec,
        tier: "escalation",
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          setAiComplaints(res.data.complaints);
          setAiStatus("ready");
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          setAiStatus("error");
        });
    },
    [token, disabled]
  );

  const addFromTemplate = useAddFromTemplate();
  const handlePickTemplate = useCallback(
    (template: DoctorRxTemplate) => {
      setCaptureNote(null);
      addFromTemplate("chief_complaints", template, (fields) =>
        addScopedTemplate("chief_complaints", template, fields),
      );
      countTemplateUse(token, template);
    },
    [addFromTemplate, token],
  );

  const handleCapture = useCallback(
    (payload: ComplaintCapturePayload) => {
      if (disabled) return;
      const result = captureComplaints(payload, complaints);
      setCaptureNote(result.note);
      applyCapture(result);
    },
    [disabled, complaints, applyCapture]
  );

  const handleCardRefine = useCallback(
    (index: number) => {
      const complaint = complaints[index];
      if (!complaint?.name.trim()) return;
      runAiParse(complaint.name, instanceIds[index]!, complaint.category);
    },
    [complaints, instanceIds, runAiParse]
  );

  const dismissAi = useCallback(() => {
    resetAiPanel();
  }, [resetAiPanel]);

  const addAiComplaints = useCallback(
    (read: AiParsedComplaint[]) => {
      if (!disabled) applyCapture(captureAiComplaints(read, complaints));
    },
    [disabled, complaints, applyCapture]
  );

  const dropAiIndex = useCallback(
    (index: number) => {
      const remaining = aiComplaints.filter((_, i) => i !== index);
      if (remaining.length === 0) {
        resetAiPanel();
      } else {
        setAiComplaints(remaining);
      }
    },
    [aiComplaints, resetAiPanel]
  );

  const handleAddAiIndex = useCallback(
    (index: number) => {
      const target = aiComplaints[index];
      if (!target) return;
      addAiComplaints([target]);
      dropAiIndex(index);
    },
    [aiComplaints, addAiComplaints, dropAiIndex]
  );

  /** Fills empty boxes only. The title stays as the doctor typed it. */
  const applyAiToRefiningCard = useCallback(
    (proposalIndex: number) => {
      const parsed = aiComplaints[proposalIndex];
      const complaint = complaints[refiningIndex];
      if (!parsed || !complaint) return;
      const patch = aiDetailsToAdd(complaint, parsed);
      if (Object.keys(patch).length > 0) {
        dispatch({ type: "UPDATE_COMPLAINT", index: refiningIndex, patch });
      }
    },
    [aiComplaints, complaints, refiningIndex, dispatch]
  );

  const handleApplyAiIndex = useCallback(
    (index: number) => {
      applyAiToRefiningCard(index);
      setCardApplied(true);
      dropAiIndex(index);
    },
    [applyAiToRefiningCard, dropAiIndex]
  );

  const handleRenameFromAi = useCallback(() => {
    const complaint = complaints[refiningIndex];
    if (!otherName || !complaint) return;
    dispatch({
      type: "UPDATE_COMPLAINT",
      index: refiningIndex,
      patch: followTitle(complaint, { name: otherName }),
    });
  }, [otherName, complaints, refiningIndex, dispatch]);

  const handleAddAllAi = useCallback(() => {
    if (!cardApplied && refiningIndex >= 0 && aiComplaints[0]) {
      applyAiToRefiningCard(0);
      addAiComplaints(aiComplaints.slice(1));
    } else {
      addAiComplaints(aiComplaints);
    }
    resetAiPanel();
  }, [
    cardApplied,
    refiningIndex,
    aiComplaints,
    applyAiToRefiningCard,
    addAiComplaints,
    resetAiPanel,
  ]);

  const handlePatch = useCallback(
    (index: number, patch: Partial<Complaint>) => {
      dispatch({ type: "UPDATE_COMPLAINT", index, patch });
    },
    [dispatch]
  );

  const handleRemove = useCallback(
    (index: number) => {
      const removedId = instanceIds[index];
      if (removedId === refiningInstanceId) resetAiPanel();
      dispatch({ type: "REMOVE_COMPLAINT", index });
      setInstanceIds((prev) => prev.filter((_, i) => i !== index));
      setActiveInstanceId((active) => (active === removedId ? null : active));
    },
    [dispatch, instanceIds, refiningInstanceId, resetAiPanel]
  );

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      dispatch({ type: "REORDER_COMPLAINTS", fromIndex, toIndex });
      setInstanceIds((prev) => {
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
    },
    [dispatch]
  );

  const handleDemote = useCallback(
    (sourceIndex: number, targetParentId: string) => {
      const err = getDemoteComplaintError(
        complaints,
        sourceIndex,
        targetParentId
      );
      if (err) {
        setDemoteError(
          formatDemoteComplaintError(err, complaints[sourceIndex]?.name ?? "")
        );
        return;
      }

      setDemoteError(null);
      const removedId = instanceIds[sourceIndex];
      dispatch({ type: "DEMOTE_COMPLAINT", sourceIndex, targetParentId });
      setInstanceIds((prev) => prev.filter((_, i) => i !== sourceIndex));
      setActiveInstanceId((active) => (active === removedId ? null : active));
    },
    [complaints, dispatch, instanceIds]
  );

  const handleDropOnTarget = useCallback(
    (targetIndex: number, intent: MainComplaintDropIntent) => {
      const sourceIndex = dragIndexRef.current;
      if (sourceIndex === null || disabled) {
        clearDragState();
        return;
      }

      if (intent === "nest") {
        handleDemote(sourceIndex, complaints[targetIndex]!.id);
        clearDragState();
        return;
      }

      const toIndex =
        intent === "before"
          ? reorderInsertBeforeIndex(sourceIndex, targetIndex)
          : reorderInsertAfterIndex(sourceIndex, targetIndex);
      handleReorder(sourceIndex, toIndex);
      clearDragState();
    },
    [disabled, clearDragState, handleDemote, complaints, handleReorder]
  );

  const dragHandleProps = useCallback(
    (index: number) => ({
      draggable: !disabled,
      // Collapse the open card when the doctor presses the handle; visual drag
      // state is deferred to onDragStart so a click-without-drag doesn't grey
      // the card (and leave it stuck when dragend never fires).
      onMouseDown: () => {
        setActiveInstanceId(null);
        setDropTarget(null);
        setDemoteError(null);
      },
      onDragStart: (e: DragEvent<HTMLDivElement>) => {
        setActiveInstanceId(null);
        setDropTarget(null);
        setDemoteError(null);
        dragIndexRef.current = index;
        e.dataTransfer?.setData(MAIN_COMPLAINT_DRAG_MIME, String(index));
        e.dataTransfer?.setData("text/plain", String(index));
        if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
        setDragIndex(index);
      },
      onDragEnd: () => {
        clearDragState();
      },
    }),
    [disabled, clearDragState]
  );

  const handleCardDragOver = useCallback(
    (targetIndex: number, e: DragEvent<HTMLDivElement>) => {
      const sourceIndex = dragIndexRef.current;
      if (sourceIndex === null || sourceIndex === targetIndex) return;

      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

      const rect = e.currentTarget.getBoundingClientRect();
      const intent = resolveMainComplaintDropIntent(e.clientY, rect);
      setDropTarget({ index: targetIndex, intent });
    },
    []
  );

  const handleListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const focusable = e.currentTarget.querySelectorAll<HTMLElement>(
      "[role='button'][aria-label*='Complaint']"
    );
    const currentIndex = Array.from(focusable).indexOf(
      document.activeElement as HTMLElement
    );
    if (currentIndex === -1) return;

    if (e.key === "ArrowDown" && currentIndex < focusable.length - 1) {
      e.preventDefault();
      focusable[currentIndex + 1]?.focus();
    } else if (e.key === "ArrowUp" && currentIndex > 0) {
      e.preventDefault();
      focusable[currentIndex - 1]?.focus();
    }
  };

  return (
    <CollapsibleContainer
      id={CHIEF_COMPLAINTS_SECTION_ID}
      ariaLabel="Chief complaints"
      title="Chief complaints"
      sectionIcon={sectionHeaderIcon(
        resolveSubjectiveSectionIcon("chief_complaints")!
      )}
      toggleLabel="Toggle chief complaints"
      scrollIntoViewIfNeeded
      stickyHeader
      depthTone
      count={complaints.length}
      open={sectionOpen}
      onOpenChange={onSectionOpenChange}
      className="scroll-mt-2"
      bodyClassName="space-y-2"
      leadingActions={
        <SectionReorderLeadingAction sectionId="chief_complaints" />
      }
      actions={
        !disabled ? (
          <SubjectiveSectionTemplateButton scope="chief_complaints" />
        ) : undefined
      }
    >
      <div className="space-y-2">
        <LastVisitComplaintsStrip disabled={disabled} />
        {!disabled ? (
          <div>
            <ComplaintCaptureBar
              disabled={disabled}
              token={token}
              onCapture={handleCapture}
              note={captureNote}
              inputId="complaint-capture"
              inputAriaLabel="Add chief complaint"
              onPickTemplate={handlePickTemplate}
            />
            <TemplateNoticeLine scope="chief_complaints" />
          </div>
        ) : null}

        {demoteError ? (
          <p className="text-xs text-destructive" role="alert">
            {demoteError}
          </p>
        ) : null}

        {complaints.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Type a complaint above and press Enter to add. Tap a card later to
            fill onset, severity, and other details.
          </p>
        ) : (
          <div className="space-y-2" onKeyDown={handleListKeyDown}>
            {complaints.map((complaint, index) => {
              const instanceId = rowIds[index]!;
              const isDropTarget = dropTarget?.index === index;
              const dropIntent = isDropTarget ? dropTarget.intent : null;

              return (
                <div key={instanceId} className="relative">
                  {isDropTarget && dropIntent === "before" ? (
                    <div
                      className="pointer-events-none absolute -top-1 left-0 right-0 z-10 h-0.5 rounded-full bg-primary"
                      aria-hidden
                    />
                  ) : null}

                  <div
                    onDragOver={(e) => handleCardDragOver(index, e)}
                    onDragLeave={(e) => {
                      if (
                        !e.currentTarget.contains(
                          e.relatedTarget as Node | null
                        )
                      ) {
                        setDropTarget((prev) =>
                          prev?.index === index ? null : prev
                        );
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndexRef.current === null) return;
                      const intent = resolveMainComplaintDropIntent(
                        e.clientY,
                        e.currentTarget.getBoundingClientRect()
                      );
                      handleDropOnTarget(index, intent);
                    }}
                  >
                    <ComplaintCard
                      index={index}
                      value={complaint}
                      scrollInstanceId={instanceId}
                      onPatch={handlePatch}
                      onRemove={handleRemove}
                      onRefine={
                        token && !disabled ? handleCardRefine : undefined
                      }
                      disabled={disabled}
                      isReadOnly={disabled}
                      isEditing={!disabled && activeInstanceId === instanceId}
                      onRequestEdit={(rowIndex) => {
                        if (disabled) return;
                        setActiveInstanceId(instanceIds[rowIndex] ?? null);
                      }}
                      onRequestCollapse={(rowIndex, source) => {
                        const rowInstanceId = instanceIds[rowIndex];
                        collapseSourceRef.current = source;
                        setActiveInstanceId((active) =>
                          active === rowInstanceId ? null : active
                        );
                      }}
                      dragHandleProps={dragHandleProps(index)}
                      token={token}
                      mainListDropIntent={dropIntent}
                      isMainListDragSource={dragIndex === index}
                      mainListDragActive={dragIndex !== null}
                      onMainNestHover={() => {
                        const sourceIndex = dragIndexRef.current;
                        if (sourceIndex !== null && sourceIndex !== index) {
                          setDropTarget({ index, intent: "nest" });
                        }
                      }}
                      onAcceptMainNestDrop={() => {
                        const sourceIndex = dragIndexRef.current;
                        if (sourceIndex !== null) {
                          handleDemote(sourceIndex, complaint.id);
                          clearDragState();
                        }
                      }}
                    />
                    {refiningInstanceId === instanceId &&
                    aiStatus !== "idle" ? (
                      <div className="mt-1">
                        <AiRefineProposal
                          status={aiStatus}
                          complaints={aiComplaints}
                          onAdd={handleAddAiIndex}
                          onAddAll={handleAddAllAi}
                          onDismiss={dismissAi}
                          onApply={cardApplied ? undefined : handleApplyAiIndex}
                          renameTo={otherName}
                          onRename={otherName ? handleRenameFromAi : undefined}
                        />
                      </div>
                    ) : null}
                  </div>

                  {isDropTarget && dropIntent === "after" ? (
                    <div
                      className="pointer-events-none absolute -bottom-1 left-0 right-0 z-10 h-0.5 rounded-full bg-primary"
                      aria-hidden
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        <SubjectiveOtherPhotosStrip disabled={disabled} />
      </div>
    </CollapsibleContainer>
  );
}
