"use client";

import { LifeBuoy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHelp } from "./help-context";

/** Opens Help. Shows nothing outside the doctor's and the front desk's screens. */
export function HelpButton({
  className,
  labelClassName,
}: {
  className?: string;
  labelClassName?: string;
}) {
  const help = useHelp();
  if (!help) return null;
  return (
    <button
      type="button"
      aria-label={help.unread ? "Help, you have an answer" : "Help"}
      title={help.unread ? "You have an answer" : "Ask for help, or tell us something is wrong"}
      onClick={help.open}
      className={className}
    >
      <span className="relative shrink-0">
        <LifeBuoy className="h-4 w-4" aria-hidden />
        {help.unread ? (
          <span
            aria-hidden
            data-testid="help-unread"
            className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-primary"
          />
        ) : null}
      </span>
      <span className={cn(labelClassName)}>Help</span>
    </button>
  );
}
