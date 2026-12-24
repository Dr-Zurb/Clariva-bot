import type { SupportKind, SupportRequest, SupportUrgency } from "@/types/support";

/** What a clinic can ask about, in the order the form shows them. */
export const KINDS: { value: SupportKind; label: string; ask: string }[] = [
  {
    value: "problem",
    label: "Something is not working",
    ask: "What were you doing, and what happened?",
  },
  { value: "question", label: "I have a question", ask: "What do you want to know?" },
  { value: "idea", label: "I have an idea", ask: "What should Axolem do, and how would it help you?" },
  { value: "complaint", label: "I'm not happy with something", ask: "Tell us what went wrong." },
  { value: "person", label: "I want to talk to a person", ask: "What is it about?" },
  { value: "account", label: "My account, payment or privacy", ask: "What do you need?" },
];

/** How bad a problem is. */
export const URGENCIES: { value: SupportUrgency; label: string }[] = [
  { value: "normal", label: "It can wait" },
  { value: "stuck", label: "I'm stuck and patients are waiting" },
  { value: "wrong_record", label: "Something wrong was saved or printed for a patient" },
  { value: "other_clinic", label: "I can see another clinic's patients" },
];

/** What to do right now, before anyone answers. No medical advice. */
export const DO_NOW: Partial<Record<SupportUrgency, string>> = {
  stuck: "Use paper for now. You can add it to the visit later.",
  wrong_record:
    "Stop and check by hand before the patient uses it. If they already have it, call them now. We can't do that for you.",
  other_clinic: "Close that page now. Please don't open, copy or photograph anything on it.",
};

export const kindLabel = (kind: SupportKind): string =>
  KINDS.find(({ value }) => value === kind)!.label;

export const urgencyLabel = (urgency: SupportUrgency): string =>
  URGENCIES.find(({ value }) => value === urgency)!.label;

/** "Done" and not "Fixed": a request can be done without anything having been broken. */
export const STATUS_LABELS: Record<SupportRequest["status"], string> = {
  sent: "Sent",
  seen: "Seen",
  done: "Done",
};

export function whenText(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
}

export const CONTACT_EMAIL = "founder@axolem.com";
