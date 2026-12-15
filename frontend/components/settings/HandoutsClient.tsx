"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { HandoutBrowser } from "@/components/handouts/HandoutBrowser";
import { SettingsPageShell } from "@/components/settings/SettingsPageShell";

export const HANDOUTS_PAGE = {
  title: "My handouts",
  description: "Guides you can give at a visit. Patients open them from the QR code on the prescription.",
};

export function HandoutsClient({ token }: { token: string }) {
  const router = useRouter();
  // The folder is in the address, so the browser's Back button goes up again.
  const folderId = useSearchParams().get("folder");
  return (
    <SettingsPageShell {...HANDOUTS_PAGE}>
      <HandoutBrowser
        token={token}
        folderId={folderId}
        onFolderChange={(next) =>
          router.push(next ? `?folder=${encodeURIComponent(next)}` : "?", { scroll: false })
        }
        className="mt-4 min-h-[60vh]"
      />
    </SettingsPageShell>
  );
}
