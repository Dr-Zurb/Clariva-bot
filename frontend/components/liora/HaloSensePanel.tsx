"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowUpRight, MoreHorizontal, Square, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useHaloSenseHandoffState } from "@/components/liora/HaloSenseHandoff";
import { HaloSenseProfile } from "@/components/liora/HaloSenseProfile";
import {
  agreeHaloSense,
  askHaloSense,
  getHaloSenseStatus,
  withdrawHaloSense,
  type HaloSenseReply,
  type HaloSenseStatus,
} from "@/lib/liora/api";
import { HALO_SENSE_AGREEMENT_COPY } from "@/lib/liora/agreement";
import { HALO_SENSE_NAME } from "@/lib/liora/name";
import type { HaloSensePageKind } from "@/lib/liora/page-map";
import { cn } from "@/lib/utils";

interface ChatTurn {
  role: "doctor" | "assistant";
  text: string;
  reply?: HaloSenseReply;
}

function startersFor(pageKey: string): readonly string[] {
  if (pageKey === "/dashboard/social/idea") {
    return ["Write this idea out"];
  }
  if (pageKey.startsWith("/dashboard/social")) {
    return ["What are the columns on Social?", "Where are my invoices?", "Where do I set my fee?"];
  }
  if (pageKey.includes("/availability")) {
    return ["Where do I set my weekly hours?", "What is a slot?", "Where do I set my fee?"];
  }
  if (pageKey.startsWith("/dashboard/insights")) {
    return ["Where do I see the practice counts?", "Where are my invoices?", "Where do I set my fee?"];
  }
  return ["Where do I set my fee?", "Where are my invoices?", "How do I change my password?"];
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
}

/**
 * Halo Sense beside the page. She suggests. The doctor decides.
 * The conversation lives in this panel only.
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
}: HaloSensePanelProps) {
  const handoff = useHaloSenseHandoffState();
  const [status, setStatus] = useState<HaloSenseStatus | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [menu, setMenu] = useState<"closed" | "open" | "confirm">("closed");
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSeen, setProfileSeen] = useState(false);
  const [pendingInsert, setPendingInsert] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [addedLists, setAddedLists] = useState<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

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
      abortRef.current?.abort();
    };
  }, [token]);

  useEffect(() => {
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
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
  }, [turns, sending, failure]);

  function stop() {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
  }

  async function send(next?: string) {
    const question = (next ?? draft).trim();
    if (!question || sendingRef.current || !status?.agreed || status.asksLeft <= 0) return;
    if (next !== undefined && next !== draft) onDraftChange(next);
    const controller = new AbortController();
    abortRef.current = controller;
    sendingRef.current = true;
    setSending(true);
    setFailure(null);
    const earlier = turns.slice(-(status.earlierLimit || 6)).map((turn) => ({
      role: turn.role,
      text: turn.text,
    }));
    const summary =
      pageKind === "app" || pageKind === "content" || pageKind === "counts"
        ? handoff.summary ?? undefined
        : undefined;
    try {
      const res = await askHaloSense(
        token,
        {
          question,
          pageKey,
          pageSummary: summary,
          earlier,
          titles: pageKey === "/dashboard/social" ? ideaTitles : undefined,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setTurns((current) => [
        ...current,
        { role: "doctor", text: question },
        { role: "assistant", text: res.data.reply.text, reply: res.data.reply },
      ]);
      onDraftChange("");
      setStatus((current) =>
        current
          ? { ...current, asksLeft: res.data.asksLeft, resetsAt: res.data.resetsAt }
          : current,
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      setFailure(error instanceof Error ? error.message : "Halo Sense could not answer just now.");
    } finally {
      if (!controller.signal.aborted) {
        sendingRef.current = false;
        setSending(false);
      }
    }
  }

  async function agree() {
    const res = await agreeHaloSense(token);
    setStatus((current) =>
      current ? { ...current, agreed: true, agreementVersion: res.data.agreementVersion } : current,
    );
  }

  async function turnOff() {
    await withdrawHaloSense(token);
    setTurns([]);
    onDraftChange("");
    setFailure(null);
    setStatus((current) => (current ? { ...current, agreed: false } : current));
    setMenu("closed");
  }

  function insertDraft(text: string) {
    const field = handoff.readField();
    if (!field) return;
    if (field.getValue().trim()) {
      setPendingInsert(text);
      return;
    }
    field.insert(text);
  }

  async function copyDraft(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
  }

  const overLimit = Boolean(status?.agreed && status.asksLeft <= 0);
  const low = Boolean(status?.agreed && status.asksLeft > 0 && status.asksLeft <= 5);

  return (
    <aside
      role="dialog"
      aria-label={HALO_SENSE_NAME}
      aria-busy={sending}
      className={cn(
        "flex min-h-0 flex-col bg-background text-foreground",
        "fixed inset-0 z-[70] md:relative md:inset-auto md:z-[70] md:w-96 md:shrink-0 md:border-l md:border-border",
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
                setTurns([]);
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

      <div
        ref={threadRef}
        className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4", profileOpen && "hidden")}
        aria-live="polite"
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
          <div className="m-auto flex w-full max-w-sm flex-col items-center gap-4 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              {HALO_SENSE_NAME} helps with the app. She suggests, and you decide.
            </p>
            {!overLimit ? (
              <div className="flex w-full flex-col gap-2">
                {startersFor(pageKey).map((question) => (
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
        {turns.map((turn, index) => (
          <div key={`${turn.role}-${index}`} className={cn("flex", turn.role === "doctor" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] text-sm", turn.role === "doctor" ? "rounded-2xl bg-muted px-3 py-2" : "w-full pr-2")}>
              <span className="sr-only">{turn.role === "doctor" ? "You" : HALO_SENSE_NAME}</span>
              <p className="whitespace-pre-wrap text-foreground">{turn.text}</p>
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
              {turn.reply?.kind === "titles" && turn.reply.titles && onAddIdeas ? (
                <Button
                  type="button"
                  size="sm"
                  className="mt-2"
                  disabled={addedLists.includes(index)}
                  onClick={() => {
                    const titles = turn.reply?.titles ?? [];
                    void onAddIdeas(titles).then(() => {
                      setAddedLists((current) => (current.includes(index) ? current : [...current, index]));
                    });
                  }}
                >
                  {addedLists.includes(index) ? "Added" : "Add to Ideas"}
                </Button>
              ) : null}
              {turn.reply?.kind === "draft" && turn.reply.draft ? (
                <div className="mt-2 rounded-xl border border-border bg-background p-3">
                  <p className="whitespace-pre-wrap">{turn.reply.draft}</p>
                  <div className="mt-2 flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => void copyDraft(turn.reply?.draft ?? "")}>
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    {handoff.fieldLabel ? (
                      <Button type="button" size="sm" onClick={() => insertDraft(turn.reply?.draft ?? "")}>
                        Insert
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ))}
        {sending ? <p className="text-sm text-muted-foreground">Thinking</p> : null}
        {failure ? (
          <div className="text-sm">
            <p>{failure}</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => void send()}>
              Try again
            </Button>
          </div>
        ) : null}
        {pendingInsert ? (
          <div className="rounded-md border border-border p-2 text-sm">
            <p>Replace what is in {handoff.fieldLabel}?</p>
            <div className="mt-2 flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  handoff.readField()?.insert(pendingInsert);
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
              disabled={sending || overLimit}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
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
