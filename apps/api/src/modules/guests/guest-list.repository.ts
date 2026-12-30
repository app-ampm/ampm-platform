import { Injectable } from "@nestjs/common";
import {
  guestSide,
  type GuestCounts,
  type GuestCountsQuery,
  type GuestListQuery,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { guestOrder, guestsAfter, PLACE } from "./guest-order.js";
import { listedGuest, type Answers, type ListedGuestRow } from "./guest-rows.js";

/** Fewer digits than this are in too many numbers to find anybody by. */
const DIGITS_MIN = 3;

/** Every word is in the guest's name or their household's, or is digits of one of the guest's numbers. */
export function guestsNamed(search: string): Prisma.GuestWhereInput[] {
  return search.split(/\s+/).map((word) => {
    const like = { contains: word, mode: "insensitive" } as const;
    const digits = /^[+\d()-]+$/.test(word) ? word.replace(/\D/g, "") : "";
    const inNumber = { contains: digits };
    return {
      OR: [
        { firstName: like },
        { lastName: like },
        { household: { name: like } },
        ...(digits.length < DIGITS_MIN ? [] : [{ phone: inNumber }, { whatsappNumber: inNumber }]),
      ],
    };
  });
}

/** The guests a list's filters leave, by what this reader may ask of their answers. */
export function guestsLeftBy(
  { side, ...filters }: GuestCountsQuery & Pick<GuestListQuery, "side">,
  answers: Answers,
): Prisma.GuestWhereInput {
  return { AND: [matching(filters, answers), side ? { household: { side } } : {}] };
}

function matching(filters: GuestCountsQuery, answers: Answers): Prisma.GuestWhereInput {
  const { projectId, search, tier, dietaryPreference, source, functionId, attendance } = filters;
  const and: Prisma.GuestWhereInput[] = search ? guestsNamed(search) : [];
  if (tier) and.push({ household: { tier } });
  if (functionId || attendance) {
    const asked = { ...(functionId && { functionId }), ...(attendance && { status: attendance }) };
    and.push({ attendance: { some: { AND: [answers ?? { id: { in: [] } }, asked] } } });
  }
  return {
    ...(projectId && { projectId }),
    ...(dietaryPreference && { dietaryPreference }),
    ...(source && { source }),
    AND: and,
  };
}

/** The guests in lists. Every read takes the scope its service worked out for the caller (`guestsInScope`). */
@Injectable()
export class GuestListRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One page, going on from where the guest named by `cursor` stands, or stood. */
  async list(
    scope: Prisma.GuestWhereInput,
    answers: Answers,
    { cursor, limit, sort, ...filters }: GuestListQuery,
  ): Promise<{ rows: ListedGuestRow[]; nextCursor: string | null }> {
    const and = [scope, guestsLeftBy(filters, answers)];
    if (cursor) {
      const { deletedAt: _standing, ...reached } = scope;
      const place = await this.prisma.guest.findFirst({
        where: { AND: [reached, { id: cursor }] },
        select: PLACE,
      });
      if (!place) return { rows: [], nextCursor: null };
      and.push(guestsAfter(sort, place));
    }
    const found = await this.prisma.guest.findMany({
      where: { AND: and },
      orderBy: guestOrder(sort),
      take: limit + 1,
      select: listedGuest(answers),
    });
    const page = found.slice(0, limit);
    const people = await this.peopleOf(page.map(({ household }) => household.id));
    const rows = page.map((row) => ({ ...row, householdGuests: people(row.household.id) }));
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  /** How many people each of these households has. Prisma's own `_count` would count every household there is. */
  private async peopleOf(ids: readonly string[]): Promise<(id: string) => number> {
    const groups = await this.prisma.guest.groupBy({
      by: ["familyGroupId"],
      where: { familyGroupId: { in: [...new Set(ids)] }, deletedAt: null },
      _count: { _all: true },
    });
    const people = new Map(groups.map((each) => [each.familyGroupId, each._count._all]));
    return (id) => people.get(id) ?? 0;
  }

  async counts(
    scope: Prisma.GuestWhereInput,
    answers: Answers,
    filters: GuestCountsQuery,
  ): Promise<GuestCounts> {
    const where = { AND: [scope, matching(filters, answers)] };
    const [sides, households, diets] = await Promise.all([
      Promise.all(
        guestSide.options.map(async (side) => ({
          side,
          guests: await this.prisma.guest.count({
            where: { AND: [where, { household: { side } }] },
          }),
        })),
      ),
      this.prisma.familyGroup.count({ where: { deletedAt: null, guests: { some: where } } }),
      this.prisma.guest.groupBy({
        by: ["dietaryPreference"],
        where,
        _count: { _all: true },
        orderBy: { dietaryPreference: "asc" },
      }),
    ]);
    return {
      guests: sides.reduce((sum, { guests }) => sum + guests, 0),
      households,
      sides: sides.filter(({ guests }) => guests > 0),
      diets: diets.map((row) => ({ diet: row.dietaryPreference, guests: row._count._all })),
    };
  }

  /**
   * How many people a wedding has invited, or one of its functions, and who put most of them on the list: whoever
   * looks again when its day or its place changes (D-327).
   */
  async standing(
    projectId: string,
    functionId: string | null,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly guests: number; readonly addedBy: string | null }> {
    const rows = await tx.guest.groupBy({
      by: ["createdBy"],
      where: {
        projectId,
        deletedAt: null,
        ...(functionId && {
          attendance: { some: { functionId, isInvited: true, deletedAt: null } },
        }),
      },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    });
    const guests = rows.reduce((sum, row) => sum + row._count.id, 0);
    return { guests, addedBy: rows[0]?.createdBy ?? null };
  }
}
