import { RsvpWelcomePage } from "@/features/rsvp/welcome-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-01, the invitation: `/rsvp#k=<secret>`, whose secret the page reads in the browser. */
export default function RsvpPage() {
  return <RsvpWelcomePage />;
}
