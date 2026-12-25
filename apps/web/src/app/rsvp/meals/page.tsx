import { RsvpNextStepPage } from "@/features/rsvp/next-step-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-04, what everybody eats: its place until slice 2d. */
export default function RsvpMeals() {
  return <RsvpNextStepPage />;
}
