/**
 * Which card’s sheet is open in this tab.
 * An alert for that card stays quiet.
 */

let openCardId: string | null = null;
const hearers = new Set<() => void>();

export function reviewSheetCard(): string | null {
  return openCardId;
}

export function setReviewSheetCard(id: string | null): void {
  openCardId = id;
  hearers.forEach((hear) => hear());
}

export function watchReviewSheetCard(hear: () => void): () => void {
  hearers.add(hear);
  return () => {
    hearers.delete(hear);
  };
}
