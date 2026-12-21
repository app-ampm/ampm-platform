import { NotFoundPage } from "@/features/errors/not-found-page";

/**
 * A page of the site that calls `notFound()`, such as a destination AMPM does not show: the section's
 * layout already draws the top bar and the footer, so this is the page alone. An address with no page at
 * all gets `app/not-found.tsx`, which draws the frame itself.
 */
export default function NotFound() {
  return <NotFoundPage />;
}
