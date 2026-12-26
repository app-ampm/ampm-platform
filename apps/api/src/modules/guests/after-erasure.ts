import type { ErasedHousehold } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

/* What becomes of a household when some of it are erased (AC-27.2, D-394): shown before, and then done. */

/** One of a household whom AMPM still holds, as far as this goes. */
export const HOUSEMATE = {
  id: true,
  firstName: true,
  lastName: true,
  ageBand: true,
  isGroupPrimary: true,
  phone: true,
  whatsappNumber: true,
  email: true,
  createdAt: true,
  deletedAt: true,
} as const satisfies Prisma.GuestSelect;

export type Housemate = Prisma.GuestGetPayload<{ select: typeof HOUSEMATE }>;

/** Of a household that is on the list or off it, once these are the only ones of it whom AMPM still holds. */
export function householdAfter(
  { isOnList }: { readonly isOnList: boolean },
  left: readonly Pick<Housemate, "deletedAt">[],
): ErasedHousehold {
  if (left.length === 0) return "erased";
  return isOnList && left.every(({ deletedAt }) => deletedAt !== null) ? "taken_off" : "stays";
}

const canBeReached = ({ phone, whatsappNumber, email }: Housemate): boolean =>
  [phone, whatsappNumber, email].some((way) => way !== null);

/** A grown-up AMPM can reach before one it cannot, before a child; among equals, who came on the list first. */
const rank = (mate: Housemate): number =>
  (mate.ageBand === "adult" ? 0 : 2) + (canBeReached(mate) ? 0 : 1);

/**
 * Whom AMPM writes to now that the main contact of a household is gone: null while somebody still is it, and when nobody
 * of the household is on the list.
 *
 * @example
 * nextContact([child, grownUp])?.id; // the grown-up's
 */
export function nextContact(left: readonly Housemate[]): Housemate | null {
  const onList = left.filter(({ deletedAt }) => deletedAt === null);
  if (onList.some(({ isGroupPrimary }) => isGroupPrimary)) return null;
  const [first] = onList.toSorted(
    (one, other) =>
      rank(one) - rank(other) ||
      one.createdAt.getTime() - other.createdAt.getTime() ||
      (one.id < other.id ? -1 : 1),
  );
  return first ?? null;
}
