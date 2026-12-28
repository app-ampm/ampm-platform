import { z } from "zod";

const count = z.number().int().nonnegative();

/**
 * The staff dashboard's counts (TW-01, D-233). Each card is the caller's to see only when their role
 * reads the list it opens; a card they may not see is null, never zero. Live chat is not here: the
 * dashboard reads it from the conversation list, which already applies each role's reach.
 */
export const staffDashboard = z
  .object({
    /**
     * Leads still at New or in a demo they opened by themselves, unowned (`isUnpickedLead`, D-442), and those of them that
     * arrived in the last seven days.
     */
    leads: z.object({ new: count, newThisWeek: count }).strict().nullable(),
    /** Enquiries waiting on AMPM (HOTEL_ENQUIRY_WAITING_ON_AMPM), and how many are a hotel's reply. */
    enquiries: z.object({ waiting: count, hotelReplied: count }).strict().nullable(),
    /** Active hotels with a stale rate card, and the age that makes rates stale. */
    hotels: z.object({ staleRates: count, maxAgeDays: count }).strict().nullable(),
    /** Subscriptions inside their expiry notice, and how many days that notice is. */
    subscriptions: z.object({ expiring: count, noticeDays: count }).strict().nullable(),
  })
  .strict();
export type StaffDashboard = z.infer<typeof staffDashboard>;
