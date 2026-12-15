"use client";

import { useState } from "react";
import { FolderOpen } from "lucide-react";
import { usePrescriptionFormShell } from "@/components/cockpit/rx/PrescriptionFormShellContext";
import { useOptionalRxForm } from "@/components/cockpit/rx/RxFormContext";
import { useVisitHandouts } from "@/components/cockpit/rx/plan/useVisitHandouts";
import { VisitHandoutsDialog } from "@/components/cockpit/rx/plan/VisitHandoutsDialog";

/** "Handouts" in the visit's top bar. Shows nothing when there is no visit around it. */
export function VisitHandoutsButton({ className }: { className?: string }) {
  const rxForm = useOptionalRxForm();
  const shell = usePrescriptionFormShell();
  return rxForm && shell ? <OpenButton className={className} /> : null;
}

function OpenButton({ className }: { className?: string }) {
  const { canChange } = useVisitHandouts();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-testid="visit-handouts-button"
        aria-label="Handouts"
        title={canChange ? "Give handouts" : "Handouts can be given while the visit is open"}
        disabled={!canChange}
        className={className}
        onClick={() => setOpen(true)}
      >
        <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">Handouts</span>
      </button>
      <VisitHandoutsDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
