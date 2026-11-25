"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type SetStateAction } from "react";
import { ArrowUp, ArrowUpRight, Check, ChevronsLeftRight, Copy, MoreHorizontal, Pencil, RotateCcw, Square, ThumbsDown, ThumbsUp, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useHaloSenseHandoffState } from "@/components/liora/HaloSenseHandoff";
import { HaloSenseProfile } from "@/components/liora/HaloSenseProfile";
import {
  SOCIAL_STARTER_WAITING,
  socialStarterAsks,
  socialStarterLine,
  type HaloSenseBoardCounts,
} from "@/components/liora/social-starter";
import {
  addHaloSenseNote,
  agreeHaloSense,
  askHaloSense,
  clearHaloSenseRating,
  getHaloSenseStatus,
  setHaloSenseRating,
  streamHaloSenseAsk,
  withdrawHaloSense,
  HALO_SENSE_NOTE_LIMIT,
  type HaloSenseStatus,
} from "@/lib/liora/api";
import { HALO_SENSE_AGREEMENT_COPY } from "@/lib/liora/agreement";
import { followUpsFor } from "@/components/liora/follow-ups";
import { HaloSenseReplyText } from "@/components/liora/reply-text";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import { readHaloSenseWide, writeHaloSenseWide } from "@/lib/liora/open-state";
import type { HaloSensePageKind } from "@/lib/liora/page-map";
import { cn } from "@/lib/utils";
import {
  emptyHaloSenseChat,
  type HaloSenseChat,
  type HaloSenseChatTurn as ChatTurn,
} from "@/components/liora/useHaloSensePanel";

/** Three dots while she answers. Still dots when the doctor asks for less motion. */
function ThinkingDots() {
  return (
    <div className="flex items-center gap-1 py-2" aria-label={`${HALO_SENSE_NAME} is thinking`} role="status">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="size-1.5 rounded-full bg-muted-foreground/70 motion-safe:animate-bounce"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  );
}

function earlierText(turn: ChatTurn): string {
  const note = turn.reply?.note?.trim();
  if (!note) return turn.text;
  return `${turn.text}\nProposed: ${note}`;
}

/** The sentence `ideaTitleReplyText` adds when the list was cut short. */
function cappedTitleLine(text: string): string | null {
  const match = /^Here are \d+ titles\. Ask again for the rest\./.exec(text);
  return match?.[0] ?? null;
}

/** A short line above the tick boxes. A numbered title reply stays ticks only. */
function titleIntro(text: string): string | null {
  const capped = cappedTitleLine(text);
  if (capped) return capped;
  if (/(?:^|\n)\d+\. /.test(text)) return null;
  const line = text.trim();
  return line.length > 0 ? line : null;
}

/** The ask rejects more than 40. Newest list first, order inside a list kept. */
const SHOWN_TITLE_MAX = 40;

function shownTitles(turns: readonly ChatTurn[]): string[] {
  const lists: string[][] = [];
  for (const turn of turns) {
    if (turn.role !== "assistant" || turn.reply?.kind !== "titles") continue;
    const titles = (turn.reply.titles ?? []).map((title) => title.trim()).filter((title) => title.length > 0);
    if (titles.length > 0) lists.push(titles);
  }
  return lists.reverse().flat().slice(0, SHOWN_TITLE_MAX);
}

function startersFor(pageKey: string): readonly string[] {
  if (pageKey === "/dashboard/social/idea") {
    return ["Write this idea out"];
  }
  if (pageKey === "/dashboard/social/making") {
    return ["Write a hook and caption"];
  }
  if (pageKey.startsWith("/dashboard/social")) {
    return SOCIAL_STARTER_WAITING;
  }
  if (pageKey.includes("/availability")) {
    return ["Where do I set my weekly hours?", "What is a slot?", "Where do I set my fee?"];
  }
  if (pageKey.startsWith("/dashboard/insights")) {
    return ["Where do I see the practice counts?", "Where are my invoices?", "Where do I set my fee?"];
  }
  return ["Where do I set my fee?", "Where are my invoices?", "How do I change my password?"];
}

function TitleChoices({
  turnId,
  titles,
  dropped,
  locked,
  onToggle,
  onAdd,
}: {
  turnId: number;
  titles: string[];
  dropped: number[];
  locked: boolean;
  onToggle: (index: number, ticked: boolean) => void;
  onAdd?: (titles: string[]) => void;
}) {
  const picked = titles.filter((_, index) => !dropped.includes(index));
  return (
    <div className="mt-2">
      <ul className="space-y-1.5">
        {titles.map((title, index) => {
          const id = `halo-sense-title-${turnId}-${index}`;
          const ticked = !dropped.includes(index);
          return (
            <li key={id} className="flex items-start gap-2">
              <Checkbox
                id={id}
                className="mt-0.5"
                checked={ticked}
                disabled={locked}
                aria-label={locked && ticked ? `${title}, added` : title}
                onCheckedChange={(value) => onToggle(index, value === true)}
              />
              <label htmlFor={id} className="text-sm text-foreground">
                {title}
                {locked && ticked ? <span className="text-xs text-muted-foreground"> Added</span> : null}
              </label>
            </li>
          );
        })}
      </ul>
      {onAdd ? (
        <Button
          type="button"
          size="sm"
          className="mt-2"
          disabled={locked || picked.length === 0}
          onClick={() => onAdd(picked)}
        >
          {locked ? "Added" : `Add ${picked.length} to Ideas`}
        </Button>
      ) : null}
    </div>
  );
}

interface HaloSensePanelProps {
  pageName: string;
  pageKey: string;
  pageKind: HaloSensePageKind;
  draft: string;
  token: string;
  onDraftChange: (value: string) => void;
  onClose: () => void;
  onOpenPage: (pageKey: string) => void;
  ideaTitles?: string[];
  onAddIdeas?: (titles: string[]) => Promise<void>;
  boardCounts?: HaloSenseBoardCounts;
  /** The shell holds this for the life of the tab. Closing the panel keeps it. */
  chat: HaloSenseChat;
  onChatChange: (next: SetStateAction<HaloSenseChat>) => void;
}

/**
 * Halo Sense beside the page. She suggests. The doctor decides.
 * The conversation lives in the shell, not in this view.
 */
export function HaloSensePanel({
  pageName,
  pageKey,
  pageKind,
  draft,
  token,
  onDraftChange,
  onClose,
  onOpenPage,
  ideaTitles,
  onAddIdeas,
  boardCounts,
  chat,
  onChatChange,
}: HaloSensePanelProps) {
  const handoff = useHaloSenseHandoffState();
  const { turns, addedLists, keptNotes, skippedNotes } = chat;
  const [status, setStatus] = useState<HaloSenseStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [menu, setMenu] = useState<"closed" | "open" | "confirm">("closed");
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSeen, setProfileSeen] = useState(false);
  const [pendingInsert, setPendingInsert] = useState<{ text: string; label: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [rateNotes, setRateNotes] = useState<Record<number, string>>({});
  const [noteEdit, setNoteEdit] = useState<{ id: number; text: string } | null>(null);
  const [noteNotice, setNoteNotice] = useState<{ id: number; text: string } | null>(null);
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [droppedTitles, setDroppedTitles] = useState<Record<number, number[]>>({});
  const [wide, setWide] = useState(false);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [statusTry, setStatusTry] = useState(0);
  const savingNote = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const pendingIdRef = useRef<number | null>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const forceBottom = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getHaloSenseStatus(token)
      .then((res) => {
        if (!cancelled) setStatus(res.data);
      })
      .catch(() => {
        if (!cancelled) setFailure("Halo Sense is not available right now.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, statusTry]);

  const onChatChangeRef = useRef(onChatChange);
  onChatChangeRef.current = onChatChange;

  useEffect(
    () => () => {
      const pendingId = pendingIdRef.current;
      abortRef.current?.abort();
      abortRef.current = null;
      pendingIdRef.current = null;
      sendingRef.current = false;
      if (pendingId === null) return;
      onChatChangeRef.current((current) => ({
        ...current,
        turns: current.turns.map((turn) =>
          turn.id === pendingId && !turn.state ? { ...turn, state: "stopped" } : turn,
        ),
      }));
    },
    [],
  );

  const editingId = editing?.id;
  useEffect(() => {
    if (editingId !== undefined) editRef.current?.focus();
  }, [editingId]);

  useEffect(() => {
    if (copiedKey === null) return;
    const timer = window.setTimeout(() => setCopiedKey(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  useLayoutEffect(() => {
    if (status?.agreed) boxRef.current?.focus();
  }, [status?.agreed]);

  const close = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    onClose();
  }, [onClose]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const wasSending = useRef(false);
  useEffect(() => {
    if (wasSending.current && !sending) boxRef.current?.focus();
    wasSending.current = sending;
  }, [sending]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    const next = Math.min(box.scrollHeight, 112);
    if (next > 0) box.style.height = `${next}px`;
  }, [draft, status?.agreed]);

  useEffect(() => {
    setWide(readHaloSenseWide());
  }, []);

  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    if (!forceBottom.current && !stickToBottom.current) return;
    thread.scrollTop = thread.scrollHeight;
    stickToBottom.current = true;
    forceBottom.current = false;
    setAwayFromLatest(false);
  }, [turns, sending, failure]);

  /** Drops the answer in flight without touching the chat. */
  function cancelPending() {
    abortRef.current?.abort();
    abortRef.current = null;
    pendingIdRef.current = null;
    sendingRef.current = false;
    setSending(false);
  }

  /** Stop keeps the doctor's message, marked Stopped, so it can be sent again or edited. */
  function stop() {
    const pendingId = pendingIdRef.current;
    cancelPending();
    if (pendingId === null) return;
    onChatChange((current) => ({
      ...current,
      turns: current.turns.map((turn) => (turn.id === pendingId ? { ...turn, state: "stopped" } : turn)),
    }));
  }

  /**
   * The message goes into the chat at once and the box clears.
   * `replaceId` resends from that doctor message: it and everything after it are dropped.
   */
  async function send(next?: string, replaceId?: number) {
    const fromBox = next === undefined;
    const question = (next ?? draft).trim();
    if (!question || sendingRef.current || !status?.agreed || status.asksLeft <= 0) return;
    const cut = replaceId === undefined ? -1 : turns.findIndex((turn) => turn.id === replaceId);
    const base = cut >= 0 ? turns.slice(0, cut) : turns;
    const earlier = base
      .filter((turn) => !turn.state)
      .slice(-(status.earlierLimit || 6))
      .map((turn) => ({ role: turn.role, text: earlierText(turn) }));
    const doctorId = chat.nextId;
    forceBottom.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    pendingIdRef.current = doctorId;
    sendingRef.current = true;
    setSending(true);
    setFailure(null);
    setEditing(null);
    onChatChange({
      ...chat,
      nextId: doctorId + 1,
      turns: [...base, { id: doctorId, role: "doctor", text: question }],
    });
    if (fromBox) onDraftChange("");
    setSpoken("");
    const assistantId = doctorId + 1;
    const summary =
      pageKind === "app" || pageKind === "content" || pageKind === "counts"
        ? handoff.summary ?? undefined
        : undefined;
    const shown = pageKey === "/dashboard/social" ? shownTitles(base) : [];
    const body = {
      question,
      pageKey,
      pageSummary: summary,
      earlier,
      titles: pageKey === "/dashboard/social" ? ideaTitles : undefined,
      ...(shown.length > 0 ? { shown } : {}),
    };
    const apply = (update: (current: HaloSenseChat) => HaloSenseChat) => {
      onChatChange((current) => {
        if (!current.turns.some((turn) => turn.id === doctorId)) return current;
        return update(current);
      });
    };
    try {
      let streamed = false;
      if (typeof streamHaloSenseAsk === "function") {
        const pending = streamHaloSenseAsk(token, body, controller.signal, (event) => {
          if (event.event === "start") {
            if (!event.sentAs || controller.signal.aborted) return;
            apply((current) => ({
              ...current,
              turns: current.turns.map((turn) =>
                turn.id === doctorId && !turn.state ? { ...turn, sentAs: event.sentAs } : turn,
              ),
            }));
            return;
          }
          if (event.event === "text") {
            if (!event.text || controller.signal.aborted) return;
            apply((current) => {
              if (!current.turns.some((turn) => turn.id === doctorId && !turn.state)) return current;
              const existing = current.turns.find((turn) => turn.id === assistantId);
              if (!existing) {
                return {
                  ...current,
                  nextId: Math.max(current.nextId, assistantId + 1),
                  turns: [...current.turns, { id: assistantId, role: "assistant", text: event.text }],
                };
              }
              return {
                ...current,
                turns: current.turns.map((turn) =>
                  turn.id === assistantId ? { ...turn, text: turn.text + event.text } : turn,
                ),
              };
            });
            return;
          }
          if (event.event === "reply") {
            if (controller.signal.aborted) return;
            apply((current) => {
              if (!current.turns.some((turn) => turn.id === doctorId && !turn.state)) return current;
              const existing = current.turns.find((turn) => turn.id === assistantId);
              const text = event.replaced || !existing?.text ? event.reply.text : existing.text;
              if (!existing) {
                return {
                  ...current,
                  nextId: Math.max(current.nextId, assistantId + 1),
                  turns: [...current.turns, { id: assistantId, role: "assistant", text, reply: event.reply }],
                };
              }
              return {
                ...current,
                turns: current.turns.map((turn) =>
                  turn.id === assistantId ? { ...turn, text, reply: event.reply } : turn,
                ),
              };
            });
            setSpoken(event.reply.text);
            return;
          }
          if (event.event === "end") {
            setStatus((current) =>
              current ? { ...current, asksLeft: event.asksLeft, resetsAt: event.resetsAt } : current,
            );
            return;
          }
          if (event.asksLeft !== undefined && event.resetsAt) {
            setStatus((current) =>
              current
                ? { ...current, asksLeft: event.asksLeft ?? current.asksLeft, resetsAt: event.resetsAt ?? current.resetsAt }
                : current,
            );
          }
          apply((current) => ({
            ...current,
            turns: current.turns
              .filter((turn) => !(turn.id === assistantId && turn.text.length === 0))
              .map((turn) =>
                turn.id === doctorId && !turn.state ? { ...turn, state: "failed", error: event.message } : turn,
              ),
          }));
          setSpoken(event.message);
        });
        const outcome = pending instanceof Promise ? await pending : pending;
        if (controller.signal.aborted) return;
        streamed = outcome === "streamed";
      }
      if (streamed) return;
      const res = await askHaloSense(token, body, controller.signal);
      if (controller.signal.aborted) return;
      const sentAs = res.data.sentAs;
      onChatChange((current) => {
        if (!current.turns.some((turn) => turn.id === doctorId && !turn.state)) return current;
        const answerId = current.nextId;
        return {
          ...current,
          nextId: answerId + 1,
          turns: [
            ...current.turns.map((turn) => (turn.id === doctorId && sentAs ? { ...turn, sentAs } : turn)),
            { id: answerId, role: "assistant", text: res.data.reply.text, reply: res.data.reply },
          ],
        };
      });
      setStatus((current) =>
        current
          ? { ...current, asksLeft: res.data.asksLeft, resetsAt: res.data.resetsAt }
          : current,
      );
      setSpoken(res.data.reply.text);
    } catch (error) {
      if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) return;
      const message = error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not answer just now.`;
      onChatChange((current) => ({
        ...current,
        turns: current.turns.map((turn) =>
          turn.id === doctorId ? { ...turn, state: "failed", error: message } : turn,
        ),
      }));
      setSpoken(message);
    } finally {
      if (!controller.signal.aborted) {
        abortRef.current = null;
        pendingIdRef.current = null;
        sendingRef.current = false;
        setSending(false);
      }
    }
  }

  function startEdit(turn: ChatTurn) {
    if (sendingRef.current) return;
    setEditing({ id: turn.id, text: turn.text });
  }

  function cancelEdit() {
    setEditing(null);
    requestAnimationFrame(() => boxRef.current?.focus());
  }

  /** Asks the same question again. The old answer is replaced. */
  function askAgain(answerId: number) {
    const at = turns.findIndex((turn) => turn.id === answerId);
    const question = turns
      .slice(0, at)
      .reverse()
      .find((turn) => turn.role === "doctor");
    if (question) void send(question.text, question.id);
  }

  function setTurnRating(turnId: number, rating: "up" | "down" | undefined) {
    onChatChange((current) => ({
      ...current,
      turns: current.turns.map((turn) => (turn.id === turnId ? { ...turn, rating } : turn)),
    }));
  }

  async function rateReply(turnId: number, next: "up" | "down") {
    const turn = turns.find((item) => item.id === turnId);
    const ticket = turn?.reply?.rate;
    if (!turn || !ticket) return;
    const previous = turn.rating;
    const clearing = previous === next;
    setTurnRating(turnId, clearing ? undefined : next);
    setRateNotes((notes) => {
      if (!notes[turnId]) return notes;
      const rest = { ...notes };
      delete rest[turnId];
      return rest;
    });
    try {
      if (clearing) await clearHaloSenseRating(token, ticket.id);
      else {
        await setHaloSenseRating(token, {
          id: ticket.id,
          skill: ticket.skill,
          model: ticket.model,
          pageKind: ticket.pageKind,
          rating: next,
        });
      }
    } catch {
      setTurnRating(turnId, previous);
      setRateNotes((notes) => ({ ...notes, [turnId]: "That thumb was not saved." }));
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
    } catch {
      // The browser refused the clipboard. The text is still on screen to select.
    }
  }

  async function agree() {
    const res = await agreeHaloSense(token);
    setStatus((current) =>
      current ? { ...current, agreed: true, agreementVersion: res.data.agreementVersion } : current,
    );
  }

  async function keepNote(id: number, text: string) {
    const line = text.trim();
    if (!line || savingNote.current) return;
    savingNote.current = true;
    setNoteNotice(null);
    try {
      await addHaloSenseNote(token, line);
      onChatChange((current) => ({
        ...current,
        keptNotes: current.keptNotes.includes(id) ? current.keptNotes : [...current.keptNotes, id],
      }));
      setNoteEdit(null);
    } catch (error) {
      setNoteNotice({
        id,
        text: error instanceof Error ? error.message : `${HALO_SENSE_NAME} could not save this.`,
      });
    } finally {
      savingNote.current = false;
    }
  }

  async function turnOff() {
    await withdrawHaloSense(token);
    cancelPending();
    setEditing(null);
    setNoteEdit(null);
    onChatChange(emptyHaloSenseChat());
    onDraftChange("");
    setFailure(null);
    setStatus((current) => (current ? { ...current, agreed: false } : current));
    setMenu("closed");
  }

  function insertDraft(text: string, label: string) {
    const fields = handoff.readFields();
    const field = fields.find((item) => item.label === label) ?? (handoff.readField()?.label === label ? handoff.readField() : null);
    if (!field) return;
    if (field.getValue().trim()) {
      setPendingInsert({ text, label });
      return;
    }
    field.insert(text);
  }

  const overLimit = Boolean(status?.agreed && status.asksLeft <= 0);
  const low = Boolean(status?.agreed && status.asksLeft > 0 && status.asksLeft <= 5);
  const onSocialBoard = pageKey === "/dashboard/social";
  const suggestions = onSocialBoard
    ? boardCounts
      ? socialStarterAsks(boardCounts)
      : SOCIAL_STARTER_WAITING
    : startersFor(pageKey);
  const intro = onSocialBoard
    ? boardCounts
      ? socialStarterLine(boardCounts)
      : "I can look at the board with you."
    : `${HALO_SENSE_NAME} helps with the app. She suggests, and you decide.`;

  return (
    <aside
      role="dialog"
      aria-label={HALO_SENSE_NAME}
      aria-busy={sending}
      className={cn(
        "flex min-h-0 flex-col bg-background text-foreground",
        "fixed inset-0 z-[70] md:relative md:inset-auto md:z-[70] md:w-96 md:shrink-0 md:border-l md:border-border",
        wide && "lg:w-[36rem]",
      )}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        close();
      }}
    >
      <div className="relative z-10 flex items-center gap-2 border-b border-border px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{HALO_SENSE_NAME}</p>
          <p className="truncate text-xs text-muted-foreground">
            On <span className="text-foreground">{pageName}</span>
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="hidden lg:inline-flex"
          aria-label={wide ? "Usual width" : "Wider panel"}
          onClick={() => {
            const next = !wide;
            setWide(next);
            writeHaloSenseWide(next);
          }}
        >
          <ChevronsLeftRight aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Menu"
          aria-expanded={menu === "open"}
          onClick={() => setMenu(menu === "closed" ? "open" : "closed")}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={close} aria-label={`Close ${HALO_SENSE_NAME}`}>
          <X aria-hidden="true" />
        </Button>
        {menu === "open" ? (
          <div className="absolute right-3 top-full z-20 mt-1 w-64 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-md">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                cancelPending();
                setEditing(null);
                setNoteEdit(null);
                onChatChange(emptyHaloSenseChat());
                onDraftChange("");
                setFailure(null);
                setMenu("closed");
              }}
            >
              New chat
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto w-full justify-start whitespace-normal py-2 text-left"
              onClick={() => {
                setProfileSeen(true);
                setProfileOpen(true);
                setMenu("closed");
              }}
            >
              What {HALO_SENSE_NAME} knows about you
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={() => setMenu("confirm")}
            >
              Turn off {HALO_SENSE_NAME}
            </Button>
          </div>
        ) : null}
      </div>

      {menu === "confirm" ? (
        <div className="border-b border-border px-4 py-3 text-sm">
          <p>
            Turn {HALO_SENSE_NAME} off? She will ask you to agree again. What she knows about you stays.
          </p>
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" onClick={() => void turnOff()}>
              Turn off
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setMenu("closed")}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {status?.agreed && profileSeen ? (
        <div className={profileOpen ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <HaloSenseProfile
            token={token}
            active={profileOpen}
            onBack={() => setProfileOpen(false)}
            onOpenPage={onOpenPage}
          />
        </div>
      ) : null}

      <p
        className="sr-only"
        aria-live="polite"
        aria-atomic="true"
        aria-label={spoken || undefined}
        data-testid="halo-sense-spoken"
      />
      <div
        ref={threadRef}
        data-testid="halo-sense-thread"
        onScroll={() => {
          const thread = threadRef.current;
          if (!thread) return;
          const atBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight <= 24;
          stickToBottom.current = atBottom;
          setAwayFromLatest(!atBottom);
        }}
        className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4", profileOpen && "hidden")}
        aria-live="off"
      >
        {status === null && !failure ? <p className="text-sm text-muted-foreground">One moment.</p> : null}
        {status && !status.agreed ? (
          <div className="m-auto w-full max-w-sm rounded-2xl border border-border bg-card p-4 text-sm shadow-sm">
            <p>{HALO_SENSE_AGREEMENT_COPY}</p>
            <div className="mt-3 flex gap-2">
              <Button type="button" size="sm" onClick={() => void agree()}>
                Agree
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={close}>
                Not now
              </Button>
            </div>
          </div>
        ) : null}
        {status?.agreed && turns.length === 0 && !sending && !failure ? (
          <div
            className={cn(
              "m-auto flex w-full max-w-sm flex-col gap-4 py-6",
              onSocialBoard ? "items-stretch text-left" : "items-center text-center",
            )}
          >
            <p className={cn("text-sm", onSocialBoard ? "text-foreground" : "text-muted-foreground")}>{intro}</p>
            {!overLimit ? (
              <div className="flex w-full flex-col gap-2" aria-label="Suggestions">
                {suggestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-left text-sm text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    onClick={() => void send(question)}
                  >
                    {question}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        {turns.map((turn, index) =>
          turn.role === "doctor" ? (
            <div key={turn.id} className="flex flex-col items-end gap-1">
              {editing?.id === turn.id ? (
                <div className="w-full max-w-[85%] rounded-2xl border border-input bg-background p-2 shadow-sm">
                  <label htmlFor={`halo-sense-edit-${turn.id}`} className="sr-only">
                    Edit your message
                  </label>
                  <textarea
                    id={`halo-sense-edit-${turn.id}`}
                    ref={editRef}
                    value={editing.text}
                    rows={2}
                    onChange={(event) => setEditing({ id: turn.id, text: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        event.stopPropagation();
                        cancelEdit();
                        return;
                      }
                      if (event.key !== "Enter" || event.shiftKey) return;
                      event.preventDefault();
                      void send(editing.text, turn.id);
                    }}
                    className="max-h-28 w-full resize-none bg-transparent px-1 py-1 text-sm text-foreground focus-visible:outline-none"
                  />
                  <div className="mt-1 flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={cancelEdit}>
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={editing.text.trim().length === 0 || sending || overLimit}
                      onClick={() => void send(editing.text, turn.id)}
                    >
                      Send
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="group flex w-full items-start justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Edit message"
                    disabled={sending}
                    onClick={() => startEdit(turn)}
                    className="mt-0.5 h-7 w-7 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                  </Button>
                  <div className="max-w-[85%] rounded-2xl bg-muted px-3 py-2 text-sm">
                    <span className="sr-only">You</span>
                    <p className="whitespace-pre-wrap text-foreground">{turn.text}</p>
                    {turn.sentAs ? (
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        <span className="sr-only">Sent as: </span>
                        <span aria-hidden="true">Sent as </span>
                        {turn.sentAs}
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
              {turn.state && editing?.id !== turn.id ? (
                <div className="flex max-w-[85%] flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
                  <span>{turn.state === "stopped" ? "Stopped." : turn.error ?? `${HALO_SENSE_NAME} could not answer just now.`}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={sending || overLimit}
                    onClick={() => void send(turn.text, turn.id)}
                  >
                    Try again
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
          <div key={turn.id} className="flex justify-start">
            <div className="w-full max-w-[85%] pr-2 text-sm">
              <span className="sr-only">{HALO_SENSE_NAME}</span>
              {turn.reply?.kind === "titles" && turn.reply.titles && turn.reply.titles.length > 0 ? (
                titleIntro(turn.text) ? (
                  <p className="text-foreground">{titleIntro(turn.text)}</p>
                ) : null
              ) : (
                <HaloSenseReplyText text={turn.text} />
              )}
              {turn.reply?.note && !skippedNotes.includes(turn.id) ? (
                keptNotes.includes(turn.id) ? (
                  <p className="mt-2 text-sm text-muted-foreground">Saved.</p>
                ) : (
                  <div className="mt-2 rounded-xl border border-border bg-background p-3">
                    <p className="text-xs font-medium text-foreground">Remember this?</p>
                    {noteEdit?.id === turn.id ? (
                      <>
                        <label htmlFor={`halo-sense-remember-${turn.id}`} className="sr-only">
                          Edit the note
                        </label>
                        <input
                          id={`halo-sense-remember-${turn.id}`}
                          value={noteEdit.text}
                          maxLength={HALO_SENSE_NOTE_LIMIT}
                          onChange={(event) => setNoteEdit({ id: turn.id, text: event.target.value })}
                          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                        />
                        <div className="mt-2 flex gap-2">
                          <Button type="button" size="sm" disabled={noteEdit.text.trim().length === 0} onClick={() => void keepNote(turn.id, noteEdit.text)}>
                            Save note
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => setNoteEdit(null)}>
                            Cancel
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="mt-1 whitespace-pre-wrap">{turn.reply.note}</p>
                        <div className="mt-2 flex gap-2">
                          <Button type="button" size="sm" onClick={() => void keepNote(turn.id, turn.reply?.note ?? "")}>
                            Yes
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setNoteEdit({ id: turn.id, text: turn.reply?.note ?? "" })}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              onChatChange((current) => ({
                                ...current,
                                skippedNotes: current.skippedNotes.includes(turn.id)
                                  ? current.skippedNotes
                                  : [...current.skippedNotes, turn.id],
                              }))
                            }
                          >
                            No
                          </Button>
                        </div>
                      </>
                    )}
                    {noteNotice?.id === turn.id ? <p className="mt-2 text-sm text-foreground">{noteNotice.text}</p> : null}
                  </div>
                )
              ) : null}
              {turn.reply?.kind === "link" && turn.reply.pageKey ? (
                <button
                  type="button"
                  className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-left text-sm text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  onClick={() => onOpenPage(turn.reply?.pageKey ?? "")}
                >
                  <span>{turn.reply.pageName ?? "Open page"}</span>
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                </button>
              ) : null}
              {turn.reply?.kind === "titles" && turn.reply.titles && turn.reply.titles.length > 0 ? (
                <TitleChoices
                  turnId={turn.id}
                  titles={turn.reply.titles}
                  dropped={droppedTitles[turn.id] ?? []}
                  locked={addedLists.includes(turn.id)}
                  onToggle={(index, ticked) => {
                    setDroppedTitles((current) => {
                      const next = new Set(current[turn.id] ?? []);
                      if (ticked) next.delete(index);
                      else next.add(index);
                      return { ...current, [turn.id]: [...next] };
                    });
                  }}
                  onAdd={
                    onAddIdeas
                      ? (picked) => {
                          void onAddIdeas(picked).then(() => {
                            onChatChange((current) => ({
                              ...current,
                              addedLists: current.addedLists.includes(turn.id)
                                ? current.addedLists
                                : [...current.addedLists, turn.id],
                            }));
                          });
                        }
                      : undefined
                  }
                />
              ) : null}
              {turn.reply?.checks && turn.reply.checks.length > 0 ? (
                <div className="mt-2 rounded-xl border border-border bg-background p-3">
                  <p className="text-xs font-medium text-foreground">Check this</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-foreground">
                    {turn.reply.checks.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {turn.reply?.kind === "draft" && turn.reply.hook ? (
                <div className="mt-2 rounded-xl border border-border bg-background p-3">
                  <p className="text-xs text-muted-foreground">Hook</p>
                  <p className="whitespace-pre-wrap">{turn.reply.hook}</p>
                  {handoff.readFields().some((field) => field.label === "Hook") ? (
                    <Button type="button" size="sm" className="mt-2" onClick={() => insertDraft(turn.reply?.hook ?? "", "Hook")}>
                      Insert hook
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {turn.reply?.kind === "draft" && turn.reply.draft ? (
                <div className="mt-2 rounded-xl border border-border bg-background p-3">
                  {turn.reply.hook ? <p className="text-xs text-muted-foreground">Caption</p> : null}
                  <p className="whitespace-pre-wrap">{turn.reply.draft}</p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyText(`${turn.id}-draft`, turn.reply?.draft ?? "")}
                    >
                      {copiedKey === `${turn.id}-draft` ? "Copied" : "Copy"}
                    </Button>
                    {handoff.readFields().some((field) => field.label === "Caption") ||
                    (!turn.reply.hook && handoff.fieldLabel) ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          insertDraft(
                            turn.reply?.draft ?? "",
                            turn.reply?.hook ? "Caption" : (handoff.readField()?.label ?? handoff.fieldLabel ?? ""),
                          )
                        }
                      >
                        {turn.reply.hook ? "Insert caption" : "Insert"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <div className="mt-1 flex items-center gap-0.5 text-muted-foreground">
                {turn.reply?.rate ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Thumbs up"
                      aria-pressed={turn.rating === "up"}
                      onClick={() => void rateReply(turn.id, "up")}
                    >
                      <ThumbsUp aria-hidden="true" className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label="Thumbs down"
                      aria-pressed={turn.rating === "down"}
                      onClick={() => void rateReply(turn.id, "down")}
                    >
                      <ThumbsDown aria-hidden="true" className="size-3.5" />
                    </Button>
                  </>
                ) : null}
                {turn.reply?.kind !== "draft" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label={copiedKey === `${turn.id}-text` ? "Copied reply" : "Copy reply"}
                    onClick={() => void copyText(`${turn.id}-text`, turn.text)}
                  >
                    {copiedKey === `${turn.id}-text` ? (
                      <Check aria-hidden="true" className="size-3.5" />
                    ) : (
                      <Copy aria-hidden="true" className="size-3.5" />
                    )}
                  </Button>
                ) : null}
                {index === turns.length - 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    aria-label="Ask again"
                    disabled={sending || overLimit}
                    onClick={() => askAgain(turn.id)}
                  >
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                  </Button>
                ) : null}
              </div>
              {rateNotes[turn.id] ? <p className="text-xs text-muted-foreground">{rateNotes[turn.id]}</p> : null}
              {index === turns.length - 1 &&
              !sending &&
              editing === null &&
              !overLimit &&
              followUpsFor(turn.reply?.kind).length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {followUpsFor(turn.reply?.kind).map((words) => (
                    <button
                      key={words}
                      type="button"
                      className="rounded-full border border-border bg-background px-2.5 py-1 text-left text-xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      onClick={() => void send(words)}
                    >
                      {words}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          ),
        )}
        {sending && !(turns[turns.length - 1]?.role === "assistant" && turns[turns.length - 1].text.length > 0) ? (
          <ThinkingDots />
        ) : null}
        {failure ? (
          <div className="text-sm">
            <p>{failure}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                setFailure(null);
                setStatusTry((current) => current + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}
        {pendingInsert ? (
          <div className="rounded-md border border-border p-2 text-sm">
            <p>Replace what is in {pendingInsert.label}?</p>
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const field =
                    handoff.readFields().find((item) => item.label === pendingInsert.label) ??
                    handoff.readField();
                  field?.insert(pendingInsert.text);
                  setPendingInsert(null);
                }}
              >
                Replace
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPendingInsert(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {status?.agreed ? (
        <div className={cn("px-3 pb-3 pt-1", profileOpen && "hidden")}>
          {awayFromLatest ? (
            <div className="mb-2 flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const thread = threadRef.current;
                  if (!thread) return;
                  thread.scrollTop = thread.scrollHeight;
                  stickToBottom.current = true;
                  forceBottom.current = false;
                  setAwayFromLatest(false);
                }}
              >
                Jump to latest
              </Button>
            </div>
          ) : null}
          {low ? (
            <p className="mb-2 px-1 text-xs text-muted-foreground">{status.asksLeft} asks left today.</p>
          ) : null}
          {overLimit ? (
            <p className="mb-2 px-1 text-xs text-muted-foreground">
              {HALO_SENSE_NAME} is done for today.
              {status.resetsAt ? ` Asks reset at ${new Date(status.resetsAt).toLocaleString()}.` : ""}
            </p>
          ) : null}
          <div className="flex items-end gap-1 rounded-2xl border border-input bg-background py-1.5 pl-3 pr-1.5 shadow-sm focus-within:ring-1 focus-within:ring-ring">
            <label htmlFor="halo-sense-box" className="sr-only">
              Message {HALO_SENSE_NAME}
            </label>
            <textarea
              id="halo-sense-box"
              ref={boxRef}
              value={draft}
              disabled={overLimit}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" && draft.length === 0 && !sending) {
                  const last = [...turns].reverse().find((turn) => turn.role === "doctor");
                  if (!last) return;
                  event.preventDefault();
                  startEdit(last);
                  return;
                }
                if (event.key !== "Enter" || event.shiftKey) return;
                event.preventDefault();
                void send();
              }}
              rows={1}
              placeholder={`Ask ${HALO_SENSE_NAME}`}
              className={cn(
                "max-h-28 min-h-9 w-full resize-none bg-transparent py-1.5 text-sm",
                "text-foreground placeholder:text-muted-foreground",
                "focus-visible:outline-none",
                "disabled:cursor-not-allowed disabled:opacity-50",
              )}
            />
            <Button
              type="button"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full"
              aria-label={sending ? "Stop" : "Send"}
              disabled={!sending && (overLimit || draft.trim().length === 0)}
              onClick={() => (sending ? stop() : void send())}
            >
              {sending ? <Square aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
            </Button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
