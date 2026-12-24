"use client";

import InstagramConnect from "@/components/settings/InstagramConnect";
import { VerificationBanner } from "@/components/dashboard/verification/VerificationBanner";
import { SettingsPageShell } from "@/components/settings/SettingsPageShell";
import { useMyPlanQuery } from "@/hooks/queries/useMyPlanQuery";
import { useSessionAccessToken } from "@/hooks/useSessionAccessToken";

/**
 * Integrations — Instagram connect for posting cards.
 * Facebook Messenger stays in-repo; omitted from this page.
 */
export default function IntegrationsPage() {
  const { token, isLoading } = useSessionAccessToken();
  const { data: plan } = useMyPlanQuery(token ?? "");

  if (isLoading || !token) {
    return (
      <SettingsPageShell
        title="Integrations"
        description="Connect Instagram to post your content."
        isLoading
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Integrations</h1>
        <p className="mt-1 text-muted-foreground">
          Connect Instagram to post your content.
        </p>
      </div>
      <VerificationBanner token={token} />
      <section aria-labelledby="channels-heading" className="space-y-4">
        <h2 id="channels-heading" className="sr-only">
          Channel connections
        </h2>
        <InstagramConnect
          token={token}
          socialLocked={plan?.socialOpen === false}
        />
      </section>
    </div>
  );
}
