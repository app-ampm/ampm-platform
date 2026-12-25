import { notFound } from "next/navigation";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** Any other address under /rsvp: a guest gets the guest pages' own 404, never the website's. */
export default function RsvpMissing() {
  notFound();
}
