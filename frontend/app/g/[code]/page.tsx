import type { Metadata } from "next";
import { SharedHandoutsPage } from "@/components/handouts/SharedHandoutsPage";

/**
 * The page behind the QR code on a prescription. The code in the address is the
 * only key, so search engines must not list it and other sites must not get it.
 */
export const metadata: Metadata = {
  title: "Your doctor's guides",
  description: "Guides from your doctor.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function Page({ params }: { params: { code: string } }) {
  return <SharedHandoutsPage code={params.code} />;
}
