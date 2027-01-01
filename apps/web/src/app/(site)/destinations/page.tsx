import type { Metadata } from "next";

import { DestinationsPage } from "@/features/destinations/destinations-page";
import {
  fetchDestinationDetails,
  fetchPublicDestinations,
} from "@/features/destinations/public-destinations";

export const metadata: Metadata = {
  title: "Destinations · AMPM",
  description:
    "The places in India where AMPM plans destination weddings: lakes, forts, beaches, backwaters and hills.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** PUB-04, the destinations page (W4): every destination the team marks public (D-241). */
export default async function Page() {
  const destinations = await fetchPublicDestinations();
  return (
    <DestinationsPage
      destinations={destinations}
      details={await fetchDestinationDetails(destinations ?? [])}
    />
  );
}
