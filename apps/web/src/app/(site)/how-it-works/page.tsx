import type { Metadata } from "next";

import { HowItWorksPage } from "@/features/how-it-works/how-it-works-page";
import { fetchActivePlans } from "@/features/how-it-works/plan-price";

export const metadata: Metadata = {
  title: "How it works · AMPM",
  description:
    "Three stages. Pay for the one you need. Hotel discovery is a subscription on its own; hotel assistance and complete management come after, only if you want them.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/**
 * PUB-02 + PUB-07, how it works and the plans (W2). The plans on sale and hotel discovery's price are
 * configuration (TW-92), read from the public plan catalogue as the page renders; without an answer
 * the stage shows its terms alone and the plans are on request.
 */
export default async function Page() {
  return <HowItWorksPage plans={await fetchActivePlans()} />;
}
