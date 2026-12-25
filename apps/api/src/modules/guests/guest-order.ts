import type { GuestListQuery } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

type Sort = GuestListQuery["sort"];

const BY_NAME = [
  { firstName: "asc" },
  { lastName: { sort: "asc", nulls: "last" } },
  { id: "asc" },
] as const satisfies Prisma.GuestOrderByWithRelationInput[];

/** A household stays together, its main contact first. */
const BY_HOUSEHOLD = [
  { household: { name: "asc" } },
  { familyGroupId: "asc" },
  { isGroupPrimary: "desc" },
  ...BY_NAME,
] as const satisfies Prisma.GuestOrderByWithRelationInput[];

export const guestOrder = (sort: Sort): Prisma.GuestOrderByWithRelationInput[] => [
  ...(sort === "household" ? BY_HOUSEHOLD : BY_NAME),
];

/** What says where a guest stands in either order. */
export const PLACE = {
  id: true,
  firstName: true,
  lastName: true,
  isGroupPrimary: true,
  familyGroupId: true,
  household: { select: { name: true } },
} as const satisfies Prisma.GuestSelect;

type Place = Prisma.GuestGetPayload<{ select: typeof PLACE }>;

/** One column of an order: the guests level with a place, and those after it; null when there can be none. */
interface Step {
  readonly level: Prisma.GuestWhereInput;
  readonly after: Prisma.GuestWhereInput | null;
}

function stepsOf(sort: Sort, place: Place): Step[] {
  const { id, firstName, lastName, isGroupPrimary, familyGroupId, household } = place;
  const byName: Step[] = [
    { level: { firstName }, after: { firstName: { gt: firstName } } },
    {
      level: { lastName },
      after:
        lastName === null ? null : { OR: [{ lastName: { gt: lastName } }, { lastName: null }] },
    },
    { level: { id }, after: { id: { gt: id } } },
  ];
  if (sort === "name") return byName;
  const { name } = household;
  return [
    { level: { household: { name } }, after: { household: { name: { gt: name } } } },
    { level: { familyGroupId }, after: { familyGroupId: { gt: familyGroupId } } },
    { level: { isGroupPrimary }, after: isGroupPrimary ? { isGroupPrimary: false } : null },
    ...byName,
  ];
}

/**
 * The guests who stand after a place in an order. It asks for the place and not for the guest who was there, so a
 * list goes on from where it stopped even when that guest has since been taken off (AC-23.1); Prisma's own cursor
 * finds nothing then.
 *
 * @example
 * prisma.guest.findMany({ where: { AND: [scope, guestsAfter("name", place)] }, orderBy: guestOrder("name") });
 */
export function guestsAfter(sort: Sort, place: Place): Prisma.GuestWhereInput {
  const steps = stepsOf(sort, place);
  return {
    OR: steps.flatMap(({ after }, index) =>
      after === null ? [] : [{ AND: [...steps.slice(0, index).map(({ level }) => level), after] }],
    ),
  };
}
