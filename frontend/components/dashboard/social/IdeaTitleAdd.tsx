"use client";

import { useState } from "react";

const COUNTS = [1, 2, 3, 4, 5] as const;

/**
 * How many titles, and an optional steer. Generate is the only add.
 * Chosen, Making, and Ready do not render this.
 */
export function IdeaTitleAdd({
  busy,
  stackCount,
  onGenerate,
  onUndo,
}: {
  busy: boolean;
  stackCount: number;
  onGenerate: (count: number, steer: string) => void;
  onUndo: () => void;
}): JSX.Element {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<(typeof COUNTS)[number]>(3);
  const [steer, setSteer] = useState("");

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-2 px-2 pb-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-background hover:text-foreground"
        >
          Add quick ideas
        </button>
        {stackCount > 0 ? (
          <button
            type="button"
            onClick={onUndo}
            disabled={busy}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
          >
            Undo
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="space-y-2 px-2 pb-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        onGenerate(count, steer.trim());
        setSteer("");
        setOpen(false);
      }}
    >
      <p className="text-xs text-muted-foreground">How many ideas?</p>
      <div className="flex gap-1">
        {COUNTS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={count === n}
            onClick={() => setCount(n)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-sm ${
              count === n
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-background hover:text-foreground"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <label className="block text-xs text-muted-foreground">
        Topic
        <input
          aria-label="Topic"
          value={steer}
          maxLength={80}
          placeholder="Parents, fees, or leave blank"
          onChange={(event) => setSteer(event.target.value)}
          className="mt-1 block w-full rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
        />
      </label>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-foreground px-2 py-1 text-xs text-background disabled:opacity-50"
        >
          Generate
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
