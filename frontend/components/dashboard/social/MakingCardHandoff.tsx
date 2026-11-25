"use client";

import {
  useHaloSenseHandoff,
  useHaloSenseHandoffAvailable,
} from "@/components/liora/HaloSenseHandoff";
import { buildHaloSenseSummary } from "@/lib/liora/handoff";

export type MakingField = "hook" | "caption";

const FORMAT_LABEL: Record<string, string> = {
  post: "post",
  reel: "reel",
  story: "story",
};

/**
 * One field is offered: the one the doctor last focused.
 * A Reel can focus Hook or Caption. Until then, Caption is the offer.
 * A Post offers Caption. A Story offers no field. A locked field is skipped.
 */
export function offeredMakingField(input: {
  format: string;
  focused: MakingField | null;
  hookLocked: boolean;
  captionLocked: boolean;
}): MakingField | null {
  const hookOk = input.format === "reel" && !input.hookLocked;
  const captionOk = (input.format === "post" || input.format === "reel") && !input.captionLocked;
  if (input.focused === "hook" && hookOk) return "hook";
  if (input.focused === "caption" && captionOk) return "caption";
  if (captionOk) return "caption";
  if (hookOk) return "hook";
  return null;
}

/**
 * An open Making or Ready card hands Halo Sense its title, topic, format,
 * and the start of the note. The format value stays lowercase so it is not
 * read as a person's name when the next line starts with a capital label.
 * Insert writes the offered field.
 * The sheet saves the way it already does.
 */
export function MakingCardHandoff({
  title,
  topic,
  format,
  note,
  hook,
  caption,
  focused,
  hookLocked = false,
  captionLocked = false,
  onInsertHook,
  onInsertCaption,
}: {
  title: string;
  topic: string;
  format: string;
  note: string;
  hook: string;
  caption: string;
  focused: MakingField | null;
  hookLocked?: boolean;
  captionLocked?: boolean;
  onInsertHook: (text: string) => void;
  onInsertCaption: (text: string) => void;
}): JSX.Element | null {
  const ready = useHaloSenseHandoffAvailable();
  if (!ready) return null;
  return (
    <MakingFields
      title={title}
      topic={topic}
      format={format}
      note={note}
      hook={hook}
      caption={caption}
      focused={focused}
      hookLocked={hookLocked}
      captionLocked={captionLocked}
      onInsertHook={onInsertHook}
      onInsertCaption={onInsertCaption}
    />
  );
}

function MakingFields({
  title,
  topic,
  format,
  note,
  hook,
  caption,
  focused,
  hookLocked,
  captionLocked,
  onInsertHook,
  onInsertCaption,
}: {
  title: string;
  topic: string;
  format: string;
  note: string;
  hook: string;
  caption: string;
  focused: MakingField | null;
  hookLocked: boolean;
  captionLocked: boolean;
  onInsertHook: (text: string) => void;
  onInsertCaption: (text: string) => void;
}): null {
  const chosen = offeredMakingField({ format, focused, hookLocked, captionLocked });
  const fields = [
    ...(format === "reel" && !hookLocked
      ? [{ label: "Hook", getValue: () => hook, insert: onInsertHook }]
      : []),
    ...((format === "post" || format === "reel") && !captionLocked
      ? [{ label: "Caption", getValue: () => caption, insert: onInsertCaption }]
      : []),
  ];
  const field = fields.find((item) => item.label === (chosen === "hook" ? "Hook" : "Caption"));
  const summary = buildHaloSenseSummary({
    Title: title,
    Topic: topic,
    Format: FORMAT_LABEL[format] ?? "",
    Note: note.slice(0, 240),
  });
  useHaloSenseHandoff("content", {
    summary,
    ...(field ? { field } : {}),
    ...(fields.length > 0 ? { fields } : {}),
  });
  return null;
}
