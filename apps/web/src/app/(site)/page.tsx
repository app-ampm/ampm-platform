import type { Metadata } from "next";

import { fetchPublicDestinations } from "@/features/destinations/public-destinations";
import { HomePage } from "@/features/home/home-page";

export const metadata: Metadata = {
  title: "AMPM Management · The wedding intelligence company",
  description:
    "Wedding architecture, hotel consultancy and destination management: strategy, property intelligence, hospitality and execution together.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** PUB-01, the home page (W1, W8), its destinations those the team marks public (D-241). */
export default async function Page() {
  return <HomePage destinations={await fetchPublicDestinations()} />;
}
