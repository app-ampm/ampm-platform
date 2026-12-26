import { RsvpIdentityPage } from "@/features/rsvp/identity-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** An ID for the hotel, from a guest's own page. */
export default function RsvpIdentity() {
  return <RsvpIdentityPage />;
}
