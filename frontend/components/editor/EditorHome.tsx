"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getEditorSession, patchEditorSettings } from "@/lib/api";
import { cn } from "@/lib/utils";
import { editorListLabel, editorTurnFirst, type SocialCardRound } from "@/components/dashboard/social/round-status";

export type EditorHomeCard = {
  id: string;
  title: string;
  unread?: number;
  round?: SocialCardRound | null;
};

function RoundsField({ token }: { token: string }) {
  const [saved, setSaved] = useState("");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    void getEditorSession(token)
      .then((res) => {
        if (gone) return;
        const next = res.data.roundsIncluded == null ? "" : String(res.data.roundsIncluded);
        setSaved(next);
        setValue(next);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [token]);

  async function save(): Promise<void> {
    const trimmed = value.trim();
    const roundsIncluded = trimmed === "" ? null : Number(trimmed);
    if (roundsIncluded != null && (!Number.isInteger(roundsIncluded) || roundsIncluded < 1 || roundsIncluded > 10)) {
      setError("Use a number from 1 to 10, or leave it empty.");
      return;
    }
    setError(null);
    try {
      const res = await patchEditorSettings(token, roundsIncluded);
      const next = res.data.roundsIncluded == null ? "" : String(res.data.roundsIncluded);
      setSaved(next);
      setValue(next);
    } catch (caught) {
      setValue(saved);
      setError(caught instanceof Error ? caught.message : "Could not save");
    }
  }

  return (
    <label className="mt-4 block text-sm text-foreground">
      Rounds you include
      <input
        aria-label="Rounds you include"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => void save()}
        className="mt-1 h-9 w-24 rounded-md border border-border bg-background px-2"
      />
      <span className="mt-1 block text-xs text-muted-foreground">
        Doctors see this before they hand you a card. Cards already with you keep the number they started with.
      </span>
      {error ? <span className="mt-1 block text-xs text-destructive">{error}</span> : null}
    </label>
  );
}

export function EditorHome({
  notice,
  cards = [],
  token,
}: {
  notice?: string;
  cards?: EditorHomeCard[];
  token?: string;
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-foreground">Content cards</h1>
      <p className="mt-1 text-muted-foreground">The cards handed to you.</p>
      {token ? <RoundsField token={token} /> : null}
      <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
        {notice ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">{notice}</p>
        ) : cards.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted-foreground">Nothing here yet.</p>
        ) : (
          <ul>
            {editorTurnFirst(cards).map((card, index) => (
              <li key={card.id} className={cn(index > 0 && "border-t border-border")}>
                <Link
                  href={`/editor/${card.id}`}
                  className="block px-5 py-4 text-sm font-medium text-foreground hover:bg-muted/50"
                >
                  <span className="block">{card.title}</span>
                  {card.round ? (
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      {editorListLabel(card.round)}
                    </span>
                  ) : null}
                  {(card.unread ?? 0) > 0 ? (
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      {`${card.unread} new`}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
