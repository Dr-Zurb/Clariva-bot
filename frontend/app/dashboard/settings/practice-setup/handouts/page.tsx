"use client";

import { HANDOUTS_PAGE, HandoutsClient } from "@/components/settings/HandoutsClient";
import { SettingsPageShell } from "@/components/settings/SettingsPageShell";
import { useSessionAccessToken } from "@/hooks/useSessionAccessToken";

export default function HandoutsPage() {
  const { token, isLoading } = useSessionAccessToken();

  if (isLoading || !token) return <SettingsPageShell {...HANDOUTS_PAGE} isLoading />;

  return <HandoutsClient token={token} />;
}
