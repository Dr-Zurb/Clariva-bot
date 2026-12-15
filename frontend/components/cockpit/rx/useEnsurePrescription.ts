"use client";

import { useCallback } from "react";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useOptionalRxForm } from "@/components/cockpit/rx/RxFormContext";
import { createPrescription } from "@/lib/api";

/** The id of the visit's prescription. Makes the draft first when there is none yet. */
export function useEnsurePrescription(): () => Promise<string> {
  const rxForm = useOptionalRxForm();
  const shell = usePrescriptionFormShell();
  const token = rxForm?.token ?? "";
  const appointmentId = rxForm?.appointmentId ?? "";
  const patientId = rxForm?.patientId;

  return useCallback(async () => {
    if (!rxForm) throw new Error("RxForm unavailable");
    const existingId = shell?.prescriptionIdRef.current;
    if (existingId) return existingId;
    const res = await createPrescription(token, {
      appointmentId,
      patientId: patientId ?? undefined,
      type: shell?.entryMode ?? "structured",
    });
    const id = res.data.prescription.id;
    if (shell) {
      shell.prescriptionIdRef.current = id;
      shell.setPrescription(res.data.prescription);
    }
    return id;
  }, [appointmentId, patientId, rxForm, shell, token]);
}
