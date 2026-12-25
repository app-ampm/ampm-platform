import { RsvpTravelPage } from "@/features/rsvp/travel-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-05, how they travel and whether they need a room. */
export default function RsvpTravel() {
  return <RsvpTravelPage />;
}
