"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { HelpButton } from "@/components/help/HelpButton";
import { HelpProvider } from "@/components/help/HelpProvider";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { reportCrash } from "@/lib/support/report-crash";
import { isClinicScreen } from "@/lib/support/where";

/**
 * Nearest boundary for dashboard layout + page crashes.
 * Next's default "Application error" hides the real exception.
 *
 * On the doctor's and the front desk's screens it also tells the Axolem team, and
 * brings its own Help, because the page that had the button is gone.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const [token, setToken] = useState("");
  const [told, setTold] = useState(false);

  useEffect(() => {
    console.error("[app-error]", error.name, error.message, error.digest ?? "");
  }, [error]);

  useEffect(() => {
    if (!isClinicScreen(pathname)) return;
    let gone = false;
    void (async () => {
      const { data } = await createClient().auth.getSession();
      const mine = data.session?.access_token;
      if (!mine || gone) return;
      setToken(mine);
      const got = await reportCrash(mine, error, pathname);
      if (!gone) setTold(got);
    })().catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [error, pathname]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col justify-center gap-3 p-6">
      <h1 className="text-xl font-semibold text-foreground">
        This screen hit an error
      </h1>
      <p className="text-sm text-muted-foreground">
        {error.message || "A client-side exception occurred."}
      </p>
      {told ? (
        <p role="status" className="text-sm text-muted-foreground">
          The Axolem team has been told. If trying again does not help, tell us what you were doing.
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="button" onClick={() => reset()}>
          Try again
        </Button>
        {token ? (
          <HelpProvider token={token}>
            <HelpButton className={buttonVariants({ variant: "outline" })} />
          </HelpProvider>
        ) : null}
      </div>
    </div>
  );
}
