import { hotelVerificationFieldGroup, type HotelStaffFreshness } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

/*
 * The staff catalogue's freshness filter (TW-21; D-233 stale rates, D-235 the field-group states). Pure, so
 * the rules read and test apart from Prisma's I/O.
 *
 * A field group is current while it has a live `verified` verification, and stale when its live
 * verifications are all `stale`: the nightly sweep stales every verification past the policy age,
 * superseded ones included, so a group re-checked since an old row went stale holds both, and the
 * verified one wins. That is the same group state as its newest verification, which the queue lists.
 */

/** A hotel whose rates are stale: a live rate card the sweep marked stale and nobody retired (D-233). */
export const STALE_RATES = {
  rateCards: { some: { status: "stale", deletedAt: null } },
} satisfies Prisma.HotelWhereInput;

/** A group of this hotel holds a stale verification and no verified one. */
function groupStale(fieldGroup: Prisma.HotelVerificationWhereInput["fieldGroup"]) {
  return {
    AND: [
      { verifications: { some: { fieldGroup, status: "stale", deletedAt: null } } },
      { verifications: { none: { fieldGroup, status: "verified", deletedAt: null } } },
    ],
  } satisfies Prisma.HotelWhereInput;
}

const ANY_GROUP_STALE = {
  OR: hotelVerificationFieldGroup.options.map(groupStale),
} satisfies Prisma.HotelWhereInput;

/**
 * The WHERE a freshness filter adds to the catalogue's. Compose it with AND, not a spread, where the
 * caller has its own AND or OR.
 *
 * @example
 * staffFreshnessWhere("never_verified");
 * // { verifications: { none: { deletedAt: null, status: { in: ["verified", "stale"] } } } }
 */
export function staffFreshnessWhere(freshness: HotelStaffFreshness): Prisma.HotelWhereInput {
  switch (freshness) {
    case "stale":
      return STALE_RATES;
    case "any_stale":
      return ANY_GROUP_STALE;
    case "current":
      return {
        AND: [
          { verifications: { some: { status: "verified", deletedAt: null } } },
          { NOT: ANY_GROUP_STALE },
        ],
      };
    case "never_verified":
      return {
        verifications: { none: { deletedAt: null, status: { in: ["verified", "stale"] } } },
      };
  }
}
