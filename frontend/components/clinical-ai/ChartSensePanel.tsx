/**
 * AxoAid on the open visit (cai-52, cai-59, cai-60).
 * The sheet and the pane share one conversation. It is not saved.
 */

"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { PanelRight } from "lucide-react";

import { ChartChangeCard } from "@/components/clinical-ai/ChartChangeCard";
import { HaloSenseChipRow, HaloSenseDoctorBubble, HaloSenseMessageBox, HaloSenseReplyColumn, HaloSenseThinking } from "@/components/liora/chat-pieces";
import { askChartSense, streamChartSense } from "@/lib/clinical-ai/client";
import { chartReplyFromEvent, planChartReply } from "@/lib/clinical-ai/chart-reply";
import { buildChartDraftSnapshot } from "@/lib/cockpit/chart-draft-snapshot";
import { chartChatSnapshot, patchChartTurn, pushChartTurn, removeChartTurn, useChartChat } from "@/lib/cockpit/chart-chat-store";
import {
  chartChangeSnapshot,
  directChartApplyEnabled,
  requestOpenChartSense,
  setDirectChartApply,
  stageChartChanges,
  undoChartChanges,
  useChartChanges,
  useChartSenseTarget,
  useSettledChartSets,
} from "@/lib/cockpit/chart-change-store";
import type { HaloSenseStreamEvent } from "@/lib/liora/api";
import { questionsLeftLine, type QuestionsLeft } from "@/lib/liora/limits";
import { useOptionalRxForm } from "@/components/cockpit/rx/RxFormContext";
import { cn } from "@/lib/utils";

const HOST_KEY = "clinical-ai-chart-host";
const STARTERS = [
  { id: "Same as last time", label: "Same as last time" },
  { id: "The usual for ", label: "The usual for …" },
  { id: "Remove the ", label: "Remove the …" },
] as const;

function rememberedHost(): "sheet" | "pane" {
  if (typeof window === "undefined") return "sheet";
  try {
    return window.localStorage.getItem(HOST_KEY) === "pane" ? "pane" : "sheet";
  } catch {
    return "sheet";
  }
}

export function rememberChartHost(host: "sheet" | "pane"): void {
  try {
    window.localStorage.setItem(HOST_KEY, host);
  } catch {
    // This browser keeps the sheet.
  }
}

export function chartHostPreference(): "sheet" | "pane" {
  return rememberedHost();
}

export function ChartSensePanel({ onUsePane }: { onUsePane?: () => void }): JSX.Element {
  const form = useOptionalRxForm();
  const target = useChartSenseTarget();
  const chat = useChartChat();
  const changes = useChartChanges();
  const settled = useSettledChartSets();
  const [draft, setDraft] = useState("");
  const [direct, setDirect] = useState(() => directChartApplyEnabled());
  const [sending, setSending] = useState(false);
  const [heard, setHeard] = useState(false);
  const [left, setLeft] = useState<QuestionsLeft | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [host, setHost] = useState<"sheet" | "pane">(chartHostPreference);
  const boxId = useId();
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const allowed = target?.allowed === true;
  const leftLine = left ? questionsLeftLine(left) : null;
  const reason = target?.reason || "Clinical AI is off.";

  useEffect(() => {
    boxRef.current?.focus();
  }, []);

  useLayoutEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [chat.turns, sending]);

  function toggleDirect(on: boolean): void {
    setDirectChartApply(on);
    setDirect(on);
  }

  function fillStarter(text: string): void {
    setDraft(text);
    requestAnimationFrame(() => {
      const box = boxRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(text.length, text.length);
    });
  }

  function stop(): void {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    setHeard(false);
  }

  function applyReply(assistantId: string, reply: ReturnType<typeof chartReplyFromEvent>, replaced: boolean): void {
    const plan = planChartReply(reply, chartChangeSnapshot().canUndo);
    const current = chartChatSnapshot().turns.find((turn) => turn.id === assistantId);
    const words = replaced || !current?.text ? plan.text : current.text;
    patchChartTurn(assistantId, { text: words, note: plan.note, operations: plan.operations });
    if (plan.runUndo) undoChartChanges();
    if (plan.operations.length > 0) stageChartChanges(plan.operations, words, assistantId);
  }

  async function send(text?: string, existingId?: string): Promise<void> {
    const question = (text ?? draft).trim();
    if (!question || !form || !target?.allowed || sending) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    setHeard(false);
    const doctorId = existingId ?? pushChartTurn({ role: "doctor", text: question });
    if (!existingId) setDraft("");
    const earlier = chartChatSnapshot()
      .turns.filter((turn) => turn.id !== doctorId && turn.text.trim().length > 0)
      .map((turn) => ({ role: turn.role, text: turn.text }));
    const body = {
      question,
      appointmentId: form.appointmentId,
      patientId: target.patientId,
      draft: JSON.stringify({
        ...buildChartDraftSnapshot(form.state.fields),
        pending: chartChangeSnapshot().items
          .filter((item) => item.state === "pending" || item.state === "edited")
          .map((item) => ({ section: item.op.section, op: item.op.op, state: item.state })),
        undo: chartChangeSnapshot().canUndo,
      }),
      earlier,
    };
    let assistantId = "";
    let refused = "";
    const ensure = (): string => {
      if (!assistantId) assistantId = pushChartTurn({ role: "assistant", text: "" });
      return assistantId;
    };
    const onEvent = (event: HaloSenseStreamEvent): void => {
      if (controller.signal.aborted) return;
      if (event.event === "text" && event.text) {
        setHeard(true);
        const id = ensure();
        const current = chartChatSnapshot().turns.find((turn) => turn.id === id);
        patchChartTurn(id, { text: `${current?.text ?? ""}${event.text}` });
        return;
      }
      if (event.event === "reply") {
        setHeard(true);
        applyReply(ensure(), chartReplyFromEvent(event.reply), event.replaced === true);
        return;
      }
      if (event.event === "error") {
        refused = event.message;
        if (event.asksLeft !== undefined) setLeft({ asksLeft: event.asksLeft, freeLeft: event.freeLeft });
        return;
      }
      if (event.event === "end") setLeft({ asksLeft: event.asksLeft, freeLeft: event.freeLeft });
    };
    try {
      const outcome = await streamChartSense(target.token, body, controller.signal, onEvent);
      if (controller.signal.aborted) return;
      if (outcome === "streamed") {
        if (refused) patchChartTurn(doctorId, { failed: true, why: refused });
        else if (existingId) patchChartTurn(existingId, { failed: false, why: undefined });
        return;
      }
      const reply = await askChartSense(target.token, body, controller.signal);
      if (controller.signal.aborted) return;
      setHeard(true);
      if (existingId) patchChartTurn(existingId, { failed: false, why: undefined });
      applyReply(ensure(), reply, true);
    } catch (error) {
      if (controller.signal.aborted) return;
      const told = error instanceof Error && "status" in error ? error.message : undefined;
      patchChartTurn(doctorId, { failed: true, why: told });
    } finally {
      if (assistantId) {
        const current = chartChatSnapshot().turns.find((turn) => turn.id === assistantId);
        if (current && current.text.trim().length === 0) removeChartTurn(assistantId);
      }
      if (abortRef.current === controller) abortRef.current = null;
      setSending(false);
      setHeard(false);
    }
  }

  function toggleHost(): void {
    const next = host === "sheet" ? "pane" : "sheet";
    setHost(next);
    rememberChartHost(next);
    if (next === "pane") onUsePane?.();
    if (next === "sheet") requestOpenChartSense();
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-hidden" data-testid="chart-sense-panel">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <button
          type="button"
          role="switch"
          aria-checked={direct}
          aria-label="Auto-apply"
          title="A one-line instruction is applied at once, and Undo stays."
          className={cn("relative h-5 w-9 shrink-0 rounded-full border", direct ? "bg-primary" : "bg-muted")}
          onClick={() => toggleDirect(!direct)}
        >
          <span className={cn("absolute top-0.5 size-3.5 rounded-full bg-background", direct ? "right-0.5" : "left-0.5")} />
        </button>
        <span className="min-w-0 flex-1 text-xs font-medium text-foreground">Auto-apply</span>
        <button
          type="button"
          aria-label={host === "sheet" ? "Open as a pane" : "Open as a sheet"}
          title={host === "sheet" ? "Open as a pane" : "Open as a sheet"}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={toggleHost}
        >
          <PanelRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div data-testid="chart-sense-thread" className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3 py-3">
        {chat.turns.length === 0 && !sending ? (
          <div className="flex flex-col gap-3 py-2">
            <p className="text-sm text-foreground">What should I write on this visit?</p>
            <HaloSenseChipRow chips={STARTERS} onSelect={fillStarter} />
          </div>
        ) : null}
        {chat.turns.map((turn) =>
          turn.role === "doctor" ? (
            <div key={turn.id} className="flex flex-col items-end gap-1">
              <HaloSenseDoctorBubble>
                <p className="whitespace-pre-wrap text-foreground">{turn.text}</p>
              </HaloSenseDoctorBubble>
              {turn.failed ? (
                <div className="flex max-w-[85%] flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
                  <span role="status">{turn.why ?? "Didn't send"}</span>
                  <button
                    type="button"
                    className="rounded border px-2 py-1 text-sm disabled:opacity-50"
                    disabled={sending}
                    onClick={() => void send(turn.text, turn.id)}
                  >
                    Try again
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <HaloSenseReplyColumn key={turn.id} mark>
              <p className="whitespace-pre-wrap text-foreground">{turn.text}</p>
              {turn.note ? <p className="text-sm text-muted-foreground">{turn.note}</p> : null}
              {changes.turnId === turn.id ? <ChartChangeCard live /> : null}
              {settled
                .filter((set) => set.turnId === turn.id)
                .map((set) => (
                  <ChartChangeCard key={set.turnId} live={false} settledLine={set.line} />
                ))}
            </HaloSenseReplyColumn>
          ),
        )}
        {sending && !heard ? <HaloSenseThinking /> : null}
        <div ref={endRef} />
      </div>
      <div className="border-t px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        <HaloSenseMessageBox
          id={boxId}
          ref={boxRef}
          label="Message AxoAid"
          value={draft}
          placeholder="Fever 3 days, PCM 650 SOS"
          disabled={!allowed}
          disabledReason={allowed ? undefined : reason}
          busy={sending}
          sendDisabled={!allowed || draft.trim().length === 0}
          onChange={setDraft}
          onSend={() => void send()}
          onStop={stop}
        />
        {leftLine ? (
          <p className="px-1 pt-1 text-xs text-muted-foreground" data-testid="chart-asks-left">
            {leftLine}
          </p>
        ) : null}
        <p className="px-1 pt-1 text-xs text-muted-foreground">Stays on this visit. Not saved.</p>
      </div>
    </div>
  );
}
