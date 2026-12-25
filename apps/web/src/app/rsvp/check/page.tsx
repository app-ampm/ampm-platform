import { RsvpCheckPage } from "@/features/rsvp/check-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-06, the whole reply before it is sent. */
export default function RsvpCheck() {
  return <RsvpCheckPage />;
}
