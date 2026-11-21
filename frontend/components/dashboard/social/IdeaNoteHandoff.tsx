"use client";

import {
  useHaloSenseHandoff,
  useHaloSenseHandoffAvailable,
} from "@/components/liora/HaloSenseHandoff";
import { buildHaloSenseSummary } from "@/lib/liora/handoff";

/**
 * The open idea hands Halo Sense its title, topic, and note.
 * Insert writes the note. The sheet saves the way it already does.
 */
export function IdeaNoteHandoff({
  title,
  topic,
  note,
  onInsert,
}: {
  title: string;
  topic: string;
  note: string;
  onInsert: (text: string) => void;
}): JSX.Element | null {
  const ready = useHaloSenseHandoffAvailable();
  if (!ready) return null;
  return <IdeaNoteFields title={title} topic={topic} note={note} onInsert={onInsert} />;
}

function IdeaNoteFields({
  title,
  topic,
  note,
  onInsert,
}: {
  title: string;
  topic: string;
  note: string;
  onInsert: (text: string) => void;
}): null {
  const summary = buildHaloSenseSummary({
    Title: title,
    Topic: topic,
    Note: note.slice(0, 240),
  });
  useHaloSenseHandoff("content", {
    summary,
    field: {
      label: "Note",
      getValue: () => note,
      insert: onInsert,
    },
  });
  return null;
}
