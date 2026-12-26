import { Injectable } from "@nestjs/common";
import type { ClientGuestNumbers, ClientHousehold, ClientHouseholdQuery } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { STANDING } from "../guest-reach.js";
import { COUNTED } from "../who-comes.js";

type People = Pick<ClientGuestNumbers, "people" | "sides" | "children" | "households">;

interface PeopleRow {
  readonly invited: number;
  readonly coming: number;
  readonly waiting: number;
  readonly bride: number;
  readonly groom: number;
  readonly children: number;
  readonly households: number;
}

const NOBODY: PeopleRow = {
  invited: 0,
  coming: 0,
  waiting: 0,
  bride: 0,
  groom: 0,
  children: 0,
  households: 0,
};

const LISTED = Prisma.sql`g.deleted_at IS NULL`;

/**
 * Everyone of a wedding who is asked to a function that still stands, with what they said of all of them together: those
 * on the list, or those who are counted.
 */
const asked = (projectId: string, who: Prisma.Sql): Prisma.Sql => Prisma.sql`
  SELECT g.id, g.family_group_id, g.age_band, g.first_name, g.last_name,
         bool_or(a.status = 'attending') AS comes,
         bool_or(a.status IN ('no_response', 'tentative')) AS open
  FROM guest_function_attendance a
  JOIN guests g ON g.id = a.guest_id AND ${who}
  JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
  WHERE a.project_id = ${projectId}::uuid AND a.is_invited AND a.deleted_at IS NULL
  GROUP BY g.id`;

/** A wedding's households asked to something, each with where it stands. */
const households = (projectId: string): Prisma.Sql => Prisma.sql`
  SELECT h.id, h.name, h.side::text AS side, count(*)::int AS people,
         CASE WHEN bool_or(asked.open) THEN 'waiting'
              WHEN bool_or(asked.comes) THEN 'coming'
              ELSE 'not_coming' END AS reply,
         lower(h.name || ' ' || string_agg(concat_ws(' ', asked.first_name, asked.last_name), ' ')) AS words
  FROM (${asked(projectId, LISTED)}) asked
  JOIN family_groups h ON h.id = asked.family_group_id AND h.deleted_at IS NULL
  GROUP BY h.id`;

/** What a family reads of its wedding's guests (D-377). It has no column of theirs beside a name, a side and an answer. */
@Injectable()
export class ClientGuestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async people(projectId: string): Promise<People> {
    const [row = NOBODY] = await this.prisma.$queryRaw<PeopleRow[]>`
      SELECT count(*)::int AS invited,
             (count(*) FILTER (WHERE asked.comes))::int AS coming,
             (count(*) FILTER (WHERE asked.open AND NOT asked.comes))::int AS waiting,
             (count(*) FILTER (WHERE asked.comes AND h.side = 'bride'))::int AS bride,
             (count(*) FILTER (WHERE asked.comes AND h.side = 'groom'))::int AS groom,
             (count(*) FILTER (WHERE asked.comes AND asked.age_band = 'child'))::int AS children,
             count(DISTINCT h.id)::int AS households
      FROM (${asked(projectId, COUNTED)}) asked
      JOIN family_groups h ON h.id = asked.family_group_id`;
    const { invited, coming, waiting, bride, groom, children } = row;
    return {
      people: { invited, coming, waiting, notComing: invited - coming - waiting },
      sides: { bride, groom, others: coming - bride - groom },
      children,
      households: row.households,
    };
  }

  /** One page by name, going on from where the household named by `cursor` stands, or stood. */
  async households(
    projectId: string,
    { cursor, limit, search, reply }: ClientHouseholdQuery,
  ): Promise<{ items: ClientHousehold[]; nextCursor: string | null }> {
    const words = search?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
    const and = [
      Prisma.sql`true`,
      ...words.map((word) => Prisma.sql`position(${word} IN home.words) > 0`),
      ...(reply ? [Prisma.sql`home.reply = ${reply}`] : []),
      ...(cursor
        ? [
            Prisma.sql`(home.name, home.id) > (
              SELECT name, id FROM family_groups WHERE id = ${cursor}::uuid AND project_id = ${projectId}::uuid)`,
          ]
        : []),
    ];
    const found = await this.prisma.$queryRaw<ClientHousehold[]>`
      SELECT home.id, home.name, home.side, home.people, home.reply
      FROM (${households(projectId)}) home
      WHERE ${Prisma.join(and, " AND ")}
      ORDER BY home.name, home.id
      LIMIT ${limit + 1}`;
    const items = found.slice(0, limit);
    return { items, nextCursor: found.length > limit ? (items.at(-1)?.id ?? null) : null };
  }

  async household(projectId: string, householdId: string): Promise<ClientHousehold | null> {
    const [found] = await this.prisma.$queryRaw<ClientHousehold[]>`
      SELECT home.id, home.name, home.side, home.people, home.reply
      FROM (${households(projectId)}) home
      WHERE home.id = ${householdId}::uuid`;
    return found ?? null;
  }

  /** Who of a household is asked to what, the main contact first, and what each said. */
  answersOf(projectId: string, familyGroupId: string) {
    const place = { isInvited: true, deletedAt: null, weddingFunction: STANDING } as const;
    return this.prisma.guest.findMany({
      where: { projectId, familyGroupId, deletedAt: null, attendance: { some: place } },
      orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        attendance: {
          where: place,
          orderBy: [
            { weddingFunction: { functionDate: "asc" } },
            { weddingFunction: { startTime: { sort: "asc", nulls: "last" } } },
            { functionId: "asc" },
          ],
          select: { status: true, weddingFunction: { select: { id: true, name: true } } },
        },
      },
    });
  }
}
