import type { Metadata } from "next";

import { AmpmversePage } from "@/features/ampmverse/ampmverse-page";

export const metadata: Metadata = {
  title: "AMPMverse · AMPM",
  description:
    "AMPM’s private wedding intelligence platform: hotels, plans, guests and budgets in one place, by invitation.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The platform's own page (AsVerse). */
export default function Page() {
  return <AmpmversePage />;
}
