import { z } from "zod";

import { uuid } from "./common";
import { guestFunctionIds, guestsMatching } from "./guests";

/*
 * Who is asked to which function (TW-50, TW-51, AC-23.3): for one guest, a household, those picked in the list, or
 * everyone its filters leave. A guest who is not asked to a function has no place on its list and no answer to give.
 */

/** The most guests picked one by one; more than that are named by the filters that leave them. */
export const GUESTS_PICKED_MAX = 200;

export const guestInvitesRequest = z
  .object({
    guestIds: z.array(uuid).min(1).max(GUESTS_PICKED_MAX).optional(),
    matching: guestsMatching.optional(),
    /** The functions they are now asked to, beside those they were. */
    invite: guestFunctionIds.default([]),
    /** And those they are no longer asked to. */
    takeOff: guestFunctionIds.default([]),
  })
  .strict()
  .refine(({ guestIds, matching }) => (guestIds === undefined) !== (matching === undefined), {
    path: ["guestIds"],
    message: "Name the guests, or the filters that leave them",
  })
  .refine(({ invite, takeOff }) => invite.length + takeOff.length > 0, {
    path: ["invite"],
    message: "Choose a function",
  })
  .refine(({ invite, takeOff }) => !invite.some((id) => takeOff.includes(id)), {
    path: ["takeOff"],
    message: "A function is either asked for or taken off",
  });
export type GuestInvitesRequest = z.infer<typeof guestInvitesRequest>;
export type GuestInvitesInput = z.input<typeof guestInvitesRequest>;

/** How many guests it changed something for: one who stood so already is not among them. */
export const guestInvitesResponse = z.object({ changed: z.number().int() }).strict();
export type GuestInvitesResponse = z.infer<typeof guestInvitesResponse>;
