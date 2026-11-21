export type SocialCardRound = {
  holder: "doctor" | "editor";
  since: string;
  cut: number | null;
  sent: number;
  included: number | null;
  extra: number;
};

export function sinceLabel(iso: string, now = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return hours === 1 ? "1 hour" : `${hours} hours`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day" : `${days} days`;
}

export function reviewHeading(
  viewer: "doctor" | "editor",
  name: string | null | undefined,
  round: SocialCardRound | null | undefined
): { title: string; used: string | null } {
  const editorName = name?.trim() || "the editor";
  if (!round) {
    return {
      title: viewer === "doctor" ? `With ${editorName}` : "With the doctor",
      used: null,
    };
  }
  if (round.holder === "editor") {
    const who = viewer === "doctor" ? `With ${editorName}` : "Your turn";
    if (round.cut == null) return { title: `${who} · First cut`, used: null };
    const n = Math.max(round.sent, 1);
    const past = round.included != null && n > round.included;
    const roundBit = past
      ? `Round ${n} · extra`
      : round.included != null
        ? `Round ${n} of ${round.included}`
        : `Round ${n}`;
    return { title: `${who} · ${roundBit}`, used: null };
  }
  const cutBit = round.cut == null ? "" : ` · Cut ${round.cut}`;
  const title = viewer === "doctor" ? `Your review${cutBit}` : `With the doctor${cutBit}`;
  const used =
    round.included != null
      ? `${round.sent} of ${round.included} rounds used`
      : round.sent > 0
        ? `${round.sent} rounds used`
        : null;
  return { title, used };
}

export function boardRoundLabel(name: string, round: SocialCardRound): string {
  if (round.holder === "doctor") {
    return round.cut == null ? "Your review" : `Your review · Cut ${round.cut}`;
  }
  if (round.cut == null) return `With ${name} · First cut`;
  return `With ${name} · Round ${Math.max(round.sent, 1)}`;
}

export function editorListLabel(round: SocialCardRound): string {
  if (round.holder === "doctor") {
    return round.cut == null ? "With the doctor" : `With the doctor · Cut ${round.cut}`;
  }
  if (round.sent > 0) return `Changes sent · Round ${round.sent}`;
  return "First cut";
}

export function roundsIncludedLabel(rounds: number | null | undefined): string {
  return typeof rounds === "number" && rounds >= 1 ? `Includes ${rounds} rounds` : "No rounds set";
}

export function changeRoundLabel(
  item: { round?: number | null; cut: number | null; createdAt: string },
  round: SocialCardRound | null | undefined
): string | null {
  if (item.cut != null || !round) return null;
  if (item.round == null) return "Not sent yet";
  if (item.round === 0) return "Added to the brief";
  const current = round.holder === "editor" ? Math.max(round.sent, 0) : null;
  if (current != null && item.round === current && item.createdAt > round.since) {
    return "Added after sending";
  }
  if (item.round !== current) return `From Round ${item.round}`;
  return null;
}

export function stepDate(iso: string): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
    date.getUTCMonth()
  ];
  return `${day} ${month}`;
}

export function dividerText(
  step: { step: string; number: number | null; requested: boolean | null; extra: boolean | null; when: string },
  changeCount: number,
  viewer: "doctor" | "editor"
): string {
  if (step.step === "doctor_file") return viewer === "doctor" ? "Your file" : "The doctor's file";
  if (step.step === "sent") {
    return step.extra
      ? `Round ${step.number} sent · extra`
      : `Round ${step.number} sent · ${changeCount} changes`;
  }
  if (step.step === "cut" && step.requested === false) {
    return `Cut ${step.number} · no changes requested`;
  }
  if (step.step === "cut") return `Cut ${step.number} · ${stepDate(step.when)}`;
  return "";
}

export function editorTurnFirst<T extends { unread?: number; round?: SocialCardRound | null }>(
  cards: readonly T[]
): T[] {
  return [...cards].sort((left, right) => {
    const leftTurn = left.round?.holder === "editor" ? 1 : 0;
    const rightTurn = right.round?.holder === "editor" ? 1 : 0;
    if (leftTurn !== rightTurn) return rightTurn - leftTurn;
    const leftNew = (left.unread ?? 0) > 0 ? 1 : 0;
    const rightNew = (right.unread ?? 0) > 0 ? 1 : 0;
    return rightNew - leftNew;
  });
}
