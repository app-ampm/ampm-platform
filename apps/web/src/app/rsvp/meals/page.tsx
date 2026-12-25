import { RsvpMealsPage } from "@/features/rsvp/meals-page";

// Matches the root layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** GR-04, what everybody eats and needs. */
export default function RsvpMeals() {
  return <RsvpMealsPage />;
}
