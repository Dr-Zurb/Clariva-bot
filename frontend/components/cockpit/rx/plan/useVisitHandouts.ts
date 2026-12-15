"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useOptionalRxForm } from "@/components/cockpit/rx/RxFormContext";
import { useEnsurePrescription } from "@/components/cockpit/rx/useEnsurePrescription";
import { useRxSectionLock, useVisitState } from "@/components/cockpit/rx/useRxLock";
import { usePrescriptionHandouts } from "@/hooks/queries/useHandoutQueries";
import { fetchGivenHandoutOpenUrl, giveHandouts, takeBackHandout } from "@/lib/api/handouts";
import { ADVICE_HANDOUT_MAX_FILES, filterAdviceAttachments } from "@/lib/cockpit/advice-media";
import { uploadAdviceFile } from "@/lib/cockpit/upload-advice-file";
import { PRESCRIPTION_HANDOUTS_MAX } from "@/lib/handouts";
import { queryKeys } from "@/lib/query/keys";

/** The handouts of the visit on screen. Every function throws with a message to show. */
export function useVisitHandouts() {
  const queryClient = useQueryClient();
  const token = useOptionalRxForm()?.token ?? "";
  const shell = usePrescriptionFormShell();
  const prescriptionId = shell?.prescription?.id ?? null;
  const ensurePrescription = useEnsurePrescription();
  const { contentLocked } = useRxSectionLock();
  const isCancelled = useVisitState() === "terminal";
  const given = usePrescriptionHandouts(token, prescriptionId);
  const guides = given.data ?? [];
  const filesForPatient = filterAdviceAttachments(shell?.attachments ?? []).length;

  /**
   * Drops a list that is still on its way. A refresh alone waits for that older
   * answer, which can be from before the change.
   */
  async function refreshGiven(id: string) {
    const queryKey = queryKeys.handouts.given(id);
    await queryClient.cancelQueries({ queryKey });
    await queryClient.invalidateQueries({ queryKey });
  }

  return {
    token,
    guides,
    guidesRoom: Math.max(0, PRESCRIPTION_HANDOUTS_MAX - guides.length),
    guidesFailed: given.isError && !given.data,
    filesForPatient,
    filesRoom: Math.max(0, ADVICE_HANDOUT_MAX_FILES - filesForPatient),
    // Until the saved visit is in, adding something would start a second draft.
    canChange: Boolean(token && shell) && !shell?.loading && !contentLocked && !isCancelled,

    async give(handoutIds: readonly string[]) {
      const id = await ensurePrescription();
      await giveHandouts(token, id, handoutIds);
      // The counts have changed. They are read again the next time the library
      // opens, so nothing moves while the doctor is still picking.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.handouts.library(),
        refetchType: "none",
      });
      await refreshGiven(id);
    },
    async takeBack(handoutId: string) {
      if (!prescriptionId) return;
      await takeBackHandout(token, prescriptionId, handoutId);
      await refreshGiven(prescriptionId);
    },
    /** A link to the guide as it was when it was given. */
    async openUrl(handoutId: string) {
      if (!prescriptionId) throw new Error("This visit has no prescription yet.");
      return fetchGivenHandoutOpenUrl(token, prescriptionId, handoutId);
    },
    async addFileForPatient(file: File) {
      const id = await ensurePrescription();
      const attachment = await uploadAdviceFile(token, id, file);
      shell?.setAttachments((before) => [...before, attachment]);
    },
  };
}

export type VisitHandouts = ReturnType<typeof useVisitHandouts>;
