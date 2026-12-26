import {
  indiaDay,
  type ClientFamilyMember,
  type ClientTeamMember,
  type ClientTeamWork,
  type ClientWeddingDetail,
  type ClientWeddingView,
} from "@ampm/core";
import { roleFromKey, type StaffRole } from "@ampm/policy";

import { isoDay } from "../../db/stored-times.js";
import type { FamilyContactRow, RepresentativeRow } from "./wedding-family.repository.js";
import type { WeddingHotelRow } from "./wedding-hotels.repository.js";
import { mainFirst } from "./wedding-places.view.js";
import type { ClientWeddingRow } from "./wedding-projects.repository.js";
import type { TeamMemberRow } from "./wedding-team.repository.js";
import type { ExternalVenueRow } from "./wedding-venues.repository.js";

/** What each of AMPM's roles does for a family; a Super Admin's says nothing they would know. */
const WORK: Readonly<Partial<Record<StaffRole, ClientTeamWork>>> = {
  PM: "planning",
  CD: "design",
  VC: "vendors",
  RG: "guests",
  HL: "travel",
  HT: "hotels",
  SM: "plan",
  FA: "payments",
};

/** One wedding for its own family (D-307): CLIENT fields only, and never the team's reason for a hold. */
export function toClientWeddingView(row: ClientWeddingRow): ClientWeddingView {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    holdMessage: row.onHoldClientMessage,
    dateFrom: isoDay(row.dateFrom),
    dateTo: isoDay(row.dateTo),
    datesTentative: row.datesTentative,
    closedOn: row.closedAt && indiaDay(row.closedAt),
    readUntil: row.clientAccessUntil && indiaDay(row.clientAccessUntil),
    destination: row.destination,
    primaryHotel: row.primaryHotel,
  };
}

/** One of AMPM's people as the family knows them: what they do, never a role's own name or how to ring them. */
function toTeamMember({ membershipId, name, isLead, roleKeys }: TeamMemberRow): ClientTeamMember {
  const works = roleKeys.flatMap((key) => {
    const role = roleFromKey(key);
    const work = role ? WORK[role] : undefined;
    return work ? [work] : [];
  });
  return { id: membershipId, name, isLead, works };
}

/**
 * The family's people in one list: the two who sign in, then the rest of the client's record. A
 * representative is one of the client's own people, so what the record says of them is said once.
 *
 * @example
 * familyPeople(representatives, contacts, principal.userId)[0]?.represents; // { side: "bride", status: "active" }
 */
export function familyPeople(
  representatives: readonly RepresentativeRow[],
  contacts: readonly FamilyContactRow[],
  readerId: string,
): ClientFamilyMember[] {
  const signIns = representatives.map(({ id, userId, clientSide, user }): ClientFamilyMember => {
    const contact = contacts.find((person) => person.userId === userId);
    return {
      id: contact?.id ?? id,
      name: contact?.name ?? user.name,
      relation: contact?.relation ?? null,
      phone: contact?.phone ?? user.phone,
      email: contact?.email ?? user.email,
      isDecisionMaker: contact?.isDecisionMaker ?? false,
      represents: { side: clientSide, status: user.status === "invited" ? "invited" : "active" },
      isYou: userId === readerId,
    };
  });
  const shown = new Set(signIns.map(({ id }) => id));
  const others = contacts
    .filter(({ id }) => !shown.has(id))
    .map(({ userId, ...person }): ClientFamilyMember => {
      return { ...person, represents: null, isYou: userId === readerId };
    });
  return [...signIns, ...others];
}

/** What one wedding's page is made of, as each repository gives it. */
export interface ClientWeddingParts {
  readonly wedding: ClientWeddingRow;
  readonly hotels: readonly WeddingHotelRow[];
  readonly venues: readonly ExternalVenueRow[];
  readonly family: readonly ClientFamilyMember[];
  readonly team: readonly TeamMemberRow[];
}

/** One wedding in full (CP-21): no notes of the team's, and no contact at a venue. */
export function toClientWeddingDetail(parts: ClientWeddingParts): ClientWeddingDetail {
  const { wedding, hotels, venues, family, team } = parts;
  return {
    ...toClientWeddingView(wedding),
    code: wedding.code,
    guestEstimate: wedding.guestEstimate,
    guestEstimateConfirmed: wedding.guestEstimateConfirmed,
    hotels: mainFirst(hotels).map(({ hotel, hotelRole }) => ({
      id: hotel.id,
      name: hotel.name,
      destinationName: hotel.destination.name,
      role: hotelRole,
    })),
    venues: venues.map(({ id, name, address }) => ({ id, name, address })),
    family: [...family],
    team: team.map(toTeamMember),
  };
}
