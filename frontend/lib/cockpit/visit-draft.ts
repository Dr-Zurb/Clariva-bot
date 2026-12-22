/** One new prescription for one visit, whoever asks first. */

import { createPrescription } from "@/lib/api";
import type { CreatePrescriptionPayload, PrescriptionWithRelations } from "@/types/prescription";

/** Drafts the server is making right now, by visit. */
const beingMade = new Map<string, Promise<PrescriptionWithRelations>>();

/**
 * Makes the visit's draft, or waits for the one that is already being made. A visit
 * without a prescription can get its first autosave, a handout and a file at the same
 * moment. Each would find no prescription yet, and two drafts would split the visit.
 *
 * Every first save of a visit must come through here, never through
 * `createPrescription`. When `isMine` is false the draft came from another caller, so
 * what is in `payload` still has to be saved on it.
 */
export async function makeVisitDraft(
  token: string,
  payload: CreatePrescriptionPayload,
): Promise<{ prescription: PrescriptionWithRelations; isMine: boolean }> {
  const { appointmentId } = payload;
  for (let other = beingMade.get(appointmentId); other; other = beingMade.get(appointmentId)) {
    try {
      return { prescription: await other, isMine: false };
    } catch {
      // The other one failed and has told its own caller. This one tries for itself.
    }
  }
  const making = createPrescription(token, payload)
    .then((res) => res.data.prescription)
    .finally(() => beingMade.delete(appointmentId));
  beingMade.set(appointmentId, making);
  return { prescription: await making, isMine: true };
}
