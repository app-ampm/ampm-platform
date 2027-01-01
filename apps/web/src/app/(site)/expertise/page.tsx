import type { Metadata } from "next";

import { ExpertisePage } from "@/features/expertise/expertise-page";

export const metadata: Metadata = {
  title: "Our Expertise · AMPM",
  description:
    "Wedding architecture, destination wedding management, hospitality, wedding consultancy and vendor governance: take the whole structure, or only the part you need.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** PUB-03, what AMPM does (AsExpertise). `/services`, its old address, leads here for good (next.config.ts). */
export default function Page() {
  return <ExpertisePage />;
}
