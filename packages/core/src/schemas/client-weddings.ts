import { z } from "zod";

import { uuid } from "./common";
import { clientSide } from "./identity";
import { externalVenue, weddingHotelRole } from "./wedding-hotels";
import { weddingProjectStatus } from "./wedding-projects";

/*
 * Contracts for a wedding as its own family reads it (CP-20 and CP-21, phase 2 slice 1h, D-315). Every
 * field is CLIENT class: no notes of the team's, no reason for a hold, no contact at a venue, and of
 * AMPM's people their names and what they do, never how to reach them.
 */

const named = z.object({ id: uuid, name: z.string() });

/**
 * One of the family's weddings: what their home opens with. `holdMessage` is what AMPM left them while it
 * is on hold; the team's reason is not here, and that there is one is not said either (D-307).
 */
export const clientWeddingView = z.object({
  id: uuid,
  name: z.string(),
  status: weddingProjectStatus,
  holdMessage: z.string().nullable(),
  dateFrom: z.iso.date(),
  dateTo: z.iso.date(),
  /** The days are a guess still, and may move. */
  datesTentative: z.boolean(),
  /**
   * The day AMPM closed it, and the last day the family reads it; null while it is open (D-428). A server from before them
   * sends neither, and a phone cannot be put back when that server is (`deploy/roll-back-prod.sh`).
   */
  closedOn: z.iso.date().nullable().default(null),
  readUntil: z.iso.date().nullable().default(null),
  destination: named.nullable(),
  primaryHotel: named.nullable(),
});
export type ClientWeddingView = z.infer<typeof clientWeddingView>;

/** The signed-in client's weddings, soonest first: one, in all but a few cases. */
export const clientWeddingList = z.object({ items: z.array(clientWeddingView) });
export type ClientWeddingList = z.infer<typeof clientWeddingList>;

/**
 * What one of AMPM's people does for a wedding, from the roles they hold. The family is told this and not
 * the role's own name, which is how AMPM speaks of itself.
 */
export const clientTeamWork = z.enum([
  "planning",
  "design",
  "vendors",
  "guests",
  "travel",
  "hotels",
  "plan",
  "payments",
]);
export type ClientTeamWork = z.infer<typeof clientTeamWork>;

/** One of AMPM's people on the wedding, as its family knows them. */
export const clientTeamMember = z.object({
  id: uuid,
  name: z.string(),
  /** Runs the wedding; the others work on it. */
  isLead: z.boolean(),
  /** Empty for someone whose role says nothing a family would know. */
  works: z.array(clientTeamWork),
});
export type ClientTeamMember = z.infer<typeof clientTeamMember>;

/** One of the family: whoever AMPM has on the client's record, and the two who sign in for them (Q5). */
export const clientFamilyMember = z.object({
  id: uuid,
  name: z.string(),
  /** Who they are to the couple ("Father of the bride"); null when AMPM was never told. */
  relation: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  isDecisionMaker: z.boolean(),
  /** For one of the two who sign in: whose side they are on, and whether they have signed in yet. */
  represents: z
    .object({ side: clientSide.nullable(), status: z.enum(["invited", "active"]) })
    .nullable(),
  /** The one who is asking. */
  isYou: z.boolean(),
});
export type ClientFamilyMember = z.infer<typeof clientFamilyMember>;

/** One wedding in full (CP-21): when and where it is, the family's people, and who at AMPM works on it. */
export const clientWeddingDetail = clientWeddingView.extend({
  /** "AMPM-2026-014": what to say on the phone. */
  code: z.string(),
  guestEstimate: z.number().int().nullable(),
  guestEstimateConfirmed: z.boolean(),
  /** The main hotel first. */
  hotels: z.array(named.extend({ destinationName: z.string(), role: weddingHotelRole })),
  venues: z.array(externalVenue.pick({ id: true, name: true, address: true })),
  /** The two who sign in, the bride's side first, then the others as AMPM recorded them. */
  family: z.array(clientFamilyMember),
  /** Whoever runs it first, then the others by name. */
  team: z.array(clientTeamMember),
});
export type ClientWeddingDetail = z.infer<typeof clientWeddingDetail>;
