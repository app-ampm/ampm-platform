import { RsvpHouseholdPage } from "@/features/rsvp/household-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-02, whose invitation it is. */
export default function RsvpHousehold() {
  return <RsvpHouseholdPage />;
}
