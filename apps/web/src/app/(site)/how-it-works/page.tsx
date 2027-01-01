import type { Metadata } from "next";

import { HowItWorksPage } from "@/features/how-it-works/how-it-works-page";
import { fetchActivePlans, planOfType } from "@/features/how-it-works/plan-price";

export const metadata: Metadata = {
  title: "How it works · AMPM",
  description:
    "Three stages, and you can stop at any of them: find the hotel, get it booked, or let AMPM build the whole wedding.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/**
 * PUB-02, how it works. Hotel discovery's price is configuration (TW-92), read from the public plan catalogue as the page
 * renders; without an answer the stage says how it is paid and no figure.
 */
export default async function Page() {
  return <HowItWorksPage discovery={planOfType(await fetchActivePlans(), "hotel_discovery")} />;
}
