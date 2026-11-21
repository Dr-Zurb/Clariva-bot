/**
 * The Ideas stack for this sitting. It is not stored on the card.
 * Opening, dragging, or leaving the stack drops Refresh and Undo for that card.
 */

export function pushIdeaStack(stack: readonly string[], ids: readonly string[]): string[] {
  const fresh = ids.filter((id) => !stack.includes(id));
  return [...fresh, ...stack];
}

export function leaveIdeaStack(stack: readonly string[], id: string): string[] {
  return stack.filter((item) => item !== id);
}

export function liftIdeaStack<T extends { id: string }>(
  shown: readonly T[],
  stack: readonly string[],
): T[] {
  if (stack.length === 0) return [...shown];
  const byId = new Map(shown.map((card) => [card.id, card]));
  const top = stack.flatMap((id) => {
    const card = byId.get(id);
    return card ? [card] : [];
  });
  const topIds = new Set(top.map((card) => card.id));
  return [...top, ...shown.filter((card) => !topIds.has(card.id))];
}

export function ideaAvoidTitles(
  cards: readonly { id: string; stage: string; title: string }[],
  stack: readonly string[],
  limit = 40,
): string[] {
  const ideas = cards.filter((card) => card.stage === "thoughts");
  const stacked = stack.flatMap((id) => ideas.filter((card) => card.id === id));
  const rest = ideas.filter((card) => !stack.includes(card.id));
  return [...stacked, ...rest]
    .map((card) => card.title.trim())
    .filter((title) => title.length > 0)
    .slice(0, limit);
}

export function showsIdeaSense(kind: string): boolean {
  return kind === "thoughts";
}
