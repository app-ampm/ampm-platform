import type { Metadata } from "next";

import { HotelConsultancyPage } from "@/features/hotel-consultancy/hotel-consultancy-page";

export const metadata: Metadata = {
  title: "Hotel Consultancy · AMPM",
  description:
    "The right hotel for a wedding, chosen on rooms, venues, access and terms: a service of its own, whoever plans the rest.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The hotel consultancy's own page (AsHotelConsultancy). */
export default function Page() {
  return <HotelConsultancyPage />;
}
