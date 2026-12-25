import { z } from "zod";

import { uuid } from "./common";
import { functionHeadcount, guestHeadcount } from "./guest-headcount";
import { reportPage } from "./reports";

/*
 * How the guests of AMPM's weddings answered (TW-83, permission-matrix §5.16 "RSVP progress and function attendance",
 * AC-30.1, D-377): numbers alone. Nobody's name, number, allergy or note is in it, on the page or in its file.
 */

/** One function of a wedding, counted as its headcount is. */
export const guestReportRow = functionHeadcount
  .extend({ wedding: z.object({ id: uuid, name: z.string() }).strict() })
  .strict();
export type GuestReportRow = z.infer<typeof guestReportRow>;

/** The people and the households of these weddings, each once however many functions they are asked to. */
export const guestReport = reportPage(
  guestReportRow,
  guestHeadcount.pick({ people: true, households: true }).strict(),
);
export type GuestReport = z.infer<typeof guestReport>;
