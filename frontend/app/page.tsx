import type { Metadata } from "next";

import { EdgeBand } from "@/components/marketing/EdgeBand";
import { FinalCtaBand } from "@/components/marketing/FinalCtaBand";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { TrustAndPrice } from "@/components/marketing/TrustAndPrice";

const TITLE = "Axolem — Doc, we're with you on your social media journey";
const DESCRIPTION =
  "Helping you with the content, the booking, the consult, the record, and the analysis. The complete flow in one place.";

// `title.absolute` keeps the landing title clean (no "· Axolem" template
// suffix) since the headline already leads with the brand name.
export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    siteName: "Axolem",
    images: [{ url: "/brand/axolem/logo-light-1200w.png", width: 1200, height: 465 }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/brand/axolem/logo-light-1200w.png"],
  },
};

export default function HomePage() {
  return (
    <div className="halo flex min-h-screen flex-col bg-white text-[hsl(var(--halo-ink))]">
      <MarketingNav />
      <main className="flex-1">
        <div className="flex min-h-[calc(100svh-4rem)] flex-col">
          <Hero />
        </div>
        <HowItWorks />
        <EdgeBand />
        <TrustAndPrice />
        <FinalCtaBand
          title="Your next post can bring the next visit."
          body={null}
        />
      </main>
      <MarketingFooter />
    </div>
  );
}
