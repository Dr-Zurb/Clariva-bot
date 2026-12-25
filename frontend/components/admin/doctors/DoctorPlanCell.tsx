"use client";

/** The plan in the doctors list. The owner changes it here, gives free months, or marks a doctor as paying. */

import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CLINIC_PLAN, CREATOR_PLAN } from "@/components/marketing/plans";
import type { AdminDoctorListItem } from "@/lib/api";
import { changeDoctorPlan, type DoctorPlan } from "@/lib/api/plan";
import { formatCurrencyINR } from "@/lib/format-date";
import type { PlanChoice } from "@/lib/plan/choice";
import { PLAN_NAMES, monthName } from "@/lib/plan/words";
import { queryKeys } from "@/lib/query/keys";

const FREE_MONTHS = 12;

const PAYING_CHOICES = [
  { id: "free", name: "Free start", questions: "300 AxoAid questions in total" },
  { id: "paying", name: "Paying", questions: "100 AxoAid questions a day" },
];

/** This month and the next eleven, as YYYY-MM-01, by the Indian date. */
export function freeMonthChoices(now: Date): string[] {
  const [year, month] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  })
    .format(now)
    .split("-")
    .map(Number);
  return Array.from({ length: FREE_MONTHS }, (_, index) =>
    new Date(Date.UTC(year, month - 1 + index, 1)).toISOString().slice(0, 10),
  );
}

function planNotes(plan: DoctorPlan): string[] {
  return [
    plan.paying ? null : "Free start",
    plan.freeUntil ? `Free until the end of ${monthName(plan.freeUntil)}` : null,
    plan.next ? `Moves to ${PLAN_NAMES[plan.next.plan]} on 1 ${monthName(plan.next.from)}` : null,
  ].filter((note): note is string => note !== null);
}

export function DoctorPlanCell({
  token,
  doctor,
}: {
  token: string;
  doctor: AdminDoctorListItem;
}) {
  const { plan, isStaff } = doctor;
  const [open, setOpen] = useState(false);
  if (isStaff) return <span className="text-xs text-muted-foreground">Staff login</span>;
  if (plan?.owner) {
    return (
      <div className="w-44">
        <p className="font-medium">Owner</p>
        <p className="text-xs text-muted-foreground">Everything is open</p>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-3">
      <div className="w-44">
        <p className="font-medium">{plan ? (PLAN_NAMES[plan.plan] ?? plan.plan) : "Not set yet"}</p>
        {plan
          ? planNotes(plan).map((note) => (
              <p key={note} className="text-xs text-muted-foreground">
                {note}
              </p>
            ))
          : null}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 px-2 text-xs"
            aria-label={`Change plan for ${doctor.fullName ?? doctor.email}`}
          >
            Change
          </Button>
        </DialogTrigger>
        <DialogContent>
          <PlanForm token={token} doctor={doctor} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PlanForm({
  token,
  doctor,
  onDone,
}: {
  token: string;
  doctor: AdminDoctorListItem;
  onDone: () => void;
}) {
  const id = useId();
  const queryClient = useQueryClient();
  const now = doctor.plan;
  const current = now?.plan === "clinic" || now?.plan === "creator" ? now.plan : null;
  const [plan, setPlan] = useState<PlanChoice | null>(current);
  const [freeUntil, setFreeUntil] = useState(now?.freeUntil ?? "");
  const [paying, setPaying] = useState(now?.paying ?? false);
  const months = freeMonthChoices(new Date());
  if (now?.freeUntil && !months.includes(now.freeUntil)) months.push(now.freeUntil);

  // A waiting move to Clinic is dropped when the owner saves Creator again.
  const planChanged = plan !== null && (plan !== current || now?.next != null);
  const freeChanged = freeUntil !== (now?.freeUntil ?? "");
  const payingChanged = paying !== (now?.paying ?? false);
  const save = useMutation({
    mutationFn: () =>
      changeDoctorPlan(token, doctor.doctorId, {
        ...(planChanged && plan ? { plan } : {}),
        ...(freeChanged ? { freeUntil: freeUntil || null } : {}),
        ...(payingChanged ? { paying } : {}),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
      onDone();
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (planChanged || freeChanged || payingChanged) save.mutate();
        else onDone();
      }}
      className="space-y-5"
    >
      <DialogHeader>
        <DialogTitle>Plan for {doctor.fullName ?? doctor.email}</DialogTitle>
        <DialogDescription>
          A new plan starts as soon as you save. Moving to Clinic locks Social
          today, and their posts are kept.
        </DialogDescription>
      </DialogHeader>
      {now && !now.canChange ? (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
          This doctor pays an agreed price of {formatCurrencyINR(now.monthlyMinor / 100)} a
          month. Choosing a plan replaces it with the plan’s price.
        </p>
      ) : null}
      <RadioGroup
        aria-label="Plan"
        value={plan ?? ""}
        onValueChange={(next) => {
          if (next === "clinic" || next === "creator") setPlan(next);
        }}
        className="gap-2"
      >
        {[CLINIC_PLAN, CREATOR_PLAN].map((item) => (
          <label
            key={item.id}
            htmlFor={`${id}-${item.id}`}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 text-sm"
          >
            <RadioGroupItem value={item.id} id={`${id}-${item.id}`} />
            <span className="flex-1 font-medium">{item.name}</span>
            <span className="text-muted-foreground">
              {formatCurrencyINR(item.monthly)} a month
            </span>
          </label>
        ))}
      </RadioGroup>
      <RadioGroup
        aria-label="Has this doctor paid?"
        value={paying ? "paying" : "free"}
        onValueChange={(next) => setPaying(next === "paying")}
        className="gap-2"
      >
        {PAYING_CHOICES.map((item) => (
          <label
            key={item.id}
            htmlFor={`${id}-${item.id}`}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 text-sm"
          >
            <RadioGroupItem value={item.id} id={`${id}-${item.id}`} />
            <span className="flex-1 font-medium">{item.name}</span>
            <span className="text-muted-foreground">{item.questions}</span>
          </label>
        ))}
      </RadioGroup>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-free-until`}>Free until the end of</Label>
        <select
          id={`${id}-free-until`}
          value={freeUntil}
          onChange={(event) => setFreeUntil(event.target.value)}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">No free months</option>
          {months.map((month) => (
            <option key={month} value={month}>
              {monthName(month)}
            </option>
          ))}
        </select>
      </div>
      {save.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {save.error.message}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
