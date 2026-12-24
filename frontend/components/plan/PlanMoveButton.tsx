"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { usePlanMove } from "@/hooks/queries/useMyPlanQuery";
import type { DoctorPlan } from "@/lib/api/plan";
import { CREATOR_PRICE, monthName } from "@/lib/plan/words";
import type { PlanChoice } from "@/lib/plan/choice";

function creatorWords(plan: DoctorPlan): string[] {
  return [
    `Social opens now. Your plan is ${CREATOR_PRICE} a month before GST, starting this month.`,
    plan.freeUntil
      ? `Your free months stay. You pay nothing until the end of ${monthName(plan.freeUntil)}.`
      : "You don’t pay anything now. We send an invoice at the end of the month.",
    "You can move back to Clinic in Billing.",
  ];
}

const CLINIC_WORDS = [
  "Clinic starts on the first of next month. You keep Creator until then.",
  "After that, Social locks. Your posts are kept, and posts you have timed are not sent.",
  "Patients can still book from the links on your old posts.",
];

/** Asks once, with the price or what locks, then moves the plan. */
export function PlanMoveButton({
  token,
  plan,
  to,
  variant = "default",
  className,
}: {
  token: string;
  plan: DoctorPlan;
  to: PlanChoice;
  variant?: "default" | "outline";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const move = usePlanMove(token);
  const name = to === "creator" ? "Creator" : "Clinic";
  const words = to === "creator" ? creatorWords(plan) : CLINIC_WORDS;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (move.isPending) return;
        move.reset();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" variant={variant} className={className}>
          Move to {name}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Move to {name}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {words.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {move.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {move.error.message}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={move.isPending}>Cancel</AlertDialogCancel>
          <Button
            type="button"
            disabled={move.isPending}
            onClick={() => move.mutate(to, { onSuccess: () => setOpen(false) })}
          >
            {move.isPending ? "Saving…" : `Move to ${name}`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
