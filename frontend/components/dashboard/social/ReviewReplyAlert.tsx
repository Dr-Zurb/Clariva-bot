"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { listEditorCards } from "@/lib/api";
import { listSocialCards, watchReviewReplies, type ReviewReply } from "./social-cards";
import { reviewSheetCard, watchReviewSheetCard } from "./review-sheet";

const ALERT_MS = 6_000;
const SAME_CARD_MS = 60_000;

export function mayShowReply(
  reply: ReviewReply,
  viewer: "doctor" | "editor",
  openCardId: string | null,
  lastShownAt: number | null,
  now: number
): boolean {
  if (reply.writer === viewer) return false;
  if (openCardId === reply.cardId) return false;
  if (lastShownAt != null && now - lastShownAt < SAME_CARD_MS) return false;
  return true;
}

type AlertItem = { cardId: string; text: string; href: string };

async function replyLabel(
  token: string,
  viewer: "doctor" | "editor",
  cardId: string
): Promise<AlertItem | null> {
  if (viewer === "editor") {
    const listed = await listEditorCards(token);
    const card = listed.data.cards.find((item) => item.id === cardId);
    if (!card?.title) return null;
    return {
      cardId,
      text: `The doctor replied · ${card.title}`,
      href: `/editor/${cardId}`,
    };
  }
  const cards = await listSocialCards(token);
  const card = cards.find((item) => item.id === cardId);
  if (!card?.title) return null;
  const who = card.editorName?.trim() || "The editor";
  return {
    cardId,
    text: `${who} replied · ${card.title}`,
    href: `/dashboard/social?card=${encodeURIComponent(cardId)}`,
  };
}

export function ReviewReplyAlert({
  token,
  viewer,
}: {
  token: string;
  viewer: "doctor" | "editor";
}): JSX.Element | null {
  const [item, setItem] = useState<AlertItem | null>(null);
  const [mounted, setMounted] = useState(false);
  const lastShown = useRef(new Map<string, number>());
  const openRef = useRef<string | null>(reviewSheetCard());

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    openRef.current = reviewSheetCard();
    return watchReviewSheetCard(() => {
      openRef.current = reviewSheetCard();
      setItem((current) => (current && current.cardId === openRef.current ? null : current));
    });
  }, []);

  useEffect(() => {
    if (!token) return;
    return watchReviewReplies(
      viewer,
      (reply) => {
        const now = Date.now();
        if (!mayShowReply(reply, viewer, openRef.current, lastShown.current.get(reply.cardId) ?? null, now)) {
          return;
        }
        lastShown.current.set(reply.cardId, now);
        void replyLabel(token, viewer, reply.cardId)
          .then((next) => {
            if (!next || reviewSheetCard() === reply.cardId) return;
            setItem(next);
          })
          .catch(() => undefined);
      },
      { token }
    );
  }, [token, viewer]);

  useEffect(() => {
    if (!item) return;
    const timer = window.setTimeout(() => setItem(null), ALERT_MS);
    return () => window.clearTimeout(timer);
  }, [item]);

  if (!mounted || !item) return null;

  return createPortal(
    <div className="fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))]">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground shadow-md ring-1 ring-border/80"
      >
        <span className="font-medium">{item.text}</span>
        <span className="flex shrink-0 items-center gap-1">
          <Link href={item.href} className="rounded-md px-2 py-1 text-sm font-medium text-primary">
            Open
          </Link>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setItem(null)}
            className="rounded-md px-2 py-1 text-sm text-muted-foreground"
          >
            Close
          </button>
        </span>
      </div>
    </div>,
    document.body
  );
}
