import type { Metadata } from "next";
import { SharedPrescriptionPage } from "@/components/ehr/SharedPrescriptionPage";

/**
 * The page behind the button in the prescription message. The token in the
 * address is the only key, so search engines must not list it and other sites
 * must not get it.
 */
export const metadata: Metadata = {
  title: "Your prescription",
  description: "The prescription from your doctor.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { t?: string | string[] };
}) {
  const token = typeof searchParams.t === "string" ? searchParams.t : "";
  return <SharedPrescriptionPage id={params.id} token={token} />;
}
