import { RsvpComingPage } from "@/features/rsvp/coming-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-03, who comes to what. */
export default function RsvpComing() {
  return <RsvpComingPage />;
}
