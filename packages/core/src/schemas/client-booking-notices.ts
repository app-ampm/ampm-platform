import { z } from "zod";

import type { BookingMilestoneType } from "./booking-milestones.js";

/**
 * When a client hears of their hotel visits and booking steps (`consultancy.client_notices`, D-265). A
 * confirmed visit is reminded `visitReminderDays` days before it and a step the client must act on
 * `stepReminderDays` days before it is due, by India's calendar; 0 sends no reminder. Steps the team adds,
 * or completes, within `stepsTogetherMinutes` of each other make one notice; 0 sends one for each.
 *
 * @example consultancyClientNotices.parse({}).visitReminderDays; // 1
 */
export const consultancyClientNotices = z.object({
  visitReminderDays: z.number().int().min(0).max(14).default(1),
  stepReminderDays: z.number().int().min(0).max(30).default(3),
  stepsTogetherMinutes: z.number().int().min(0).max(1440).default(60),
});
export type ConsultancyClientNotices = z.infer<typeof consultancyClientNotices>;

/**
 * The booking steps a client acts on, so the ones they are reminded of (D-265): signing the contract,
 * paying, and naming who sleeps where. The others are AMPM's or the hotel's to do.
 */
export const CLIENT_BOOKING_STEPS: readonly BookingMilestoneType[] = [
  "contract_signed",
  "advance_paid",
  "rooming_list_due",
  "balance_due",
];
