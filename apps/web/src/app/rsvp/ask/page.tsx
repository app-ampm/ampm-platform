import { RsvpAskPage } from "@/features/rsvp/ask-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-09, a message to the RSVP team. */
export default function RsvpAsk() {
  return <RsvpAskPage />;
}
