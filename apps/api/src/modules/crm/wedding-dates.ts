import { errors, passedWeddingDate, type WeddingDates } from "@ampm/core";

/**
 * A wedding still to plan is today or later by India's calendar (D-268): from the website's enquiry,
 * from Sales taking a lead by hand, and from the client's own "Your wedding" step. The forms say it
 * first; this refuses it whatever sends it. Whether a day has passed depends on when it is asked, so it
 * is a business rule and not part of the contract.
 *
 *   assertWeddingAhead(request);
 */
export function assertWeddingAhead(dates: WeddingDates): void {
  const passed = passedWeddingDate(dates, new Date());
  if (passed === null) return;
  throw errors.validation([
    { path: passed, message: "This day has passed. Enter today or a later day." },
  ]);
}
