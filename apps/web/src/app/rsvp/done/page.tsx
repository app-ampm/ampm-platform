import { RsvpDonePage } from "@/features/rsvp/done-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-07, the thank you, once the reply is sent. */
export default function RsvpDone() {
  return <RsvpDonePage />;
}
