"use client";

import { useEffect, useRef, useState } from "react";
import { getEditorCard, type EditorCardDetail } from "@/lib/api";
import { applyWordChanges, focusedWord, type HeldWord } from "./card-follow";
import {
  listSocialCards,
  watchSocialCardPings,
  type CardPing,
  type SocialCard,
  type SocialCardWords,
  type SocialFileKind,
} from "./social-cards";

export type IncomingFile = {
  id: string;
  fileId: string | null;
  fileKind: SocialFileKind | null;
  hasFile: boolean;
};

function stillHanded(card: Pick<SocialCard, "stage" | "handoff">): boolean {
  return card.stage === "making" && card.handoff === "with_editor";
}

function editorAsCard(card: EditorCardDetail): SocialCard {
  return { ...card, pagePath: null };
}

async function loadFollowCard(
  token: string,
  viewer: "doctor" | "editor",
  cardId: string
): Promise<SocialCard | "missing" | null> {
  if (viewer === "editor") {
    try {
      const listed = await getEditorCard(token, cardId);
      return editorAsCard(listed.data.card);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "";
      if (/not found/i.test(message)) return "missing";
      return null;
    }
  }
  try {
    const cards = await listSocialCards(token);
    return cards.find((item) => item.id === cardId) ?? null;
  } catch {
    return null;
  }
}

/**
 * One open sheet hears this card’s signals and asks the server.
 * The pushed row is never shown.
 */
export function useCardFollow(input: {
  token: string;
  cardId: string;
  viewer: "doctor" | "editor";
  enabled: boolean;
  words: SocialCardWords;
  note: string;
  fileId: string | null;
  onDraft: (patch: { words?: Partial<SocialCardWords>; note?: string }) => void;
  onFile: (file: IncomingFile) => void;
}): {
  pendingCutId: string | null;
  held: HeldWord | null;
  returned: boolean;
  takeFile: () => void;
  loadHeld: () => void;
  markReturned: () => void;
} {
  const [pending, setPending] = useState<IncomingFile | null>(null);
  const [held, setHeld] = useState<HeldWord | null>(null);
  const [returned, setReturned] = useState(false);
  const wordsRef = useRef(input.words);
  const noteRef = useRef(input.note);
  const fileRef = useRef(input.fileId);
  const draftRef = useRef(input.onDraft);
  const fileCb = useRef(input.onFile);
  wordsRef.current = input.words;
  noteRef.current = input.note;
  fileRef.current = input.fileId;
  draftRef.current = input.onDraft;
  fileCb.current = input.onFile;

  useEffect(() => {
    setPending(null);
    setHeld(null);
    setReturned(false);
  }, [input.cardId]);

  useEffect(() => {
    if (!input.enabled || !input.token) return;
    let gone = false;
    const stop = watchSocialCardPings(
      input.cardId,
      (ping: CardPing) => {
        void loadFollowCard(input.token, input.viewer, input.cardId).then((loaded) => {
          if (gone) return;
          const editorLost =
            input.viewer === "editor" &&
            (loaded === "missing" ||
              (loaded != null &&
                !stillHanded(loaded) &&
                (ping.kind === "handoff" || ping.kind === "stage")));
          if (editorLost) {
            setReturned(true);
            return;
          }
          if (!loaded || loaded === "missing") return;
          if (ping.kind === "file") {
            const nextId = loaded.fileId ?? null;
            if (nextId === fileRef.current) return;
            setPending({
              id: `${loaded.updatedAt}:${nextId ?? "none"}`,
              fileId: nextId,
              fileKind: loaded.fileKind,
              hasFile: loaded.hasFile,
            });
          }
          if (ping.kind === "words") {
            const change = applyWordChanges(
              { ...wordsRef.current, note: noteRef.current },
              loaded.words,
              focusedWord()
            );
            if (Object.keys(change.words).length > 0 || change.note !== undefined) {
              draftRef.current({
                ...(Object.keys(change.words).length > 0 ? { words: change.words } : {}),
                ...(change.note !== undefined ? { note: change.note } : {}),
              });
            }
            setHeld(change.held);
          }
        });
      },
      { token: input.token }
    );
    return () => {
      gone = true;
      stop();
    };
  }, [input.enabled, input.token, input.cardId, input.viewer]);

  return {
    pendingCutId: pending?.id ?? null,
    held,
    returned,
    takeFile() {
      if (!pending) return;
      const next = pending;
      fileRef.current = next.fileId;
      setPending(null);
      fileCb.current(next);
    },
    loadHeld() {
      if (!held) return;
      if (held.key === "note") draftRef.current({ note: held.value });
      else draftRef.current({ words: { [held.key]: held.value } });
      setHeld(null);
    },
    markReturned() {
      setReturned(true);
    },
  };
}
