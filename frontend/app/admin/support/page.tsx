/**
 * Help requests from clinics, and the bugs behind them.
 * ?request=<id> opens one request, from the link in the email.
 */

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { SupportDeskClient } from "@/components/admin/support/SupportDeskClient";
import { requireAdminAuth } from "@/lib/auth/server-user";

export const metadata = { title: "Help requests · Admin" };

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }> | { request?: string | string[] };
}) {
  const { token } = await requireAdminAuth();
  const { request } = await Promise.resolve(searchParams);

  return (
    <div>
      <AdminPageHeader
        title="Help requests"
        description="What clinics asked, and the bugs behind it. Opening one shows the clinic it was seen."
      />
      <SupportDeskClient
        token={token}
        initialRequestId={typeof request === "string" ? request : null}
      />
    </div>
  );
}
