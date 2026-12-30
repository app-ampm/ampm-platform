import { Injectable } from "@nestjs/common";
import type { ComingGuestNeeds, GuestHeadcount } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { AnswerCount } from "./guest-headcount.js";
import { STANDING } from "./guest-reach.js";
import { COUNTED } from "./who-comes.js";

type Totals = Pick<GuestHeadcount, "people" | "households">;

interface TotalsRow {
  readonly invited: number;
  readonly coming: number;
  readonly waiting: number;
  readonly households: number;
  readonly householdsWaiting: number;
}

/** Counts a wedding's answers. Nothing it finds is stored, so no number can be behind the answers (AC-11.6). */
@Injectable()
export class GuestHeadcountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Everyone asked to a function of these weddings, counted by function, answer, food and age. */
  answers(projectIds: readonly string[]): Promise<AnswerCount[]> {
    // Said of the guests too, or PostgreSQL reads those of every wedding to find these.
    const of = [...projectIds];
    return this.prisma.$queryRaw<AnswerCount[]>`
      SELECT a.function_id AS "functionId", a.status::text AS status, g.dietary_preference::text AS diet,
             g.age_band::text AS "ageBand", count(*)::int AS guests
      FROM guest_function_attendance a
      JOIN guests g ON g.id = a.guest_id AND g.project_id = ANY(${of}::uuid[]) AND ${COUNTED}
      WHERE a.project_id = ANY(${of}::uuid[]) AND a.is_invited AND a.deleted_at IS NULL
      GROUP BY 1, 2, 3, 4`;
  }

  /** The people asked to anything that still stands, each once however many functions they are asked to. */
  async totals(projectIds: readonly string[]): Promise<Totals> {
    const of = [...projectIds];
    const [row] = await this.prisma.$queryRaw<TotalsRow[]>`
      WITH asked AS (
        SELECT g.id, g.family_group_id,
               bool_or(a.status = 'attending') AS coming,
               bool_or(a.status IN ('no_response', 'tentative')) AS waiting
        FROM guest_function_attendance a
        JOIN guests g ON g.id = a.guest_id AND g.project_id = ANY(${of}::uuid[]) AND ${COUNTED}
        JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
        WHERE a.project_id = ANY(${of}::uuid[]) AND a.is_invited AND a.deleted_at IS NULL
        GROUP BY g.id
      )
      SELECT count(*)::int AS invited,
             (count(*) FILTER (WHERE coming))::int AS coming,
             (count(*) FILTER (WHERE waiting))::int AS waiting,
             count(DISTINCT family_group_id)::int AS households,
             (count(DISTINCT family_group_id) FILTER (WHERE waiting))::int AS "householdsWaiting"
      FROM asked`;
    const { invited = 0, coming = 0, waiting = 0 } = row ?? {};
    const { households = 0, householdsWaiting = 0 } = row ?? {};
    return {
      people: { invited, coming, waiting },
      households: { invited: households, waiting: householdsWaiting },
    };
  }

  /** Everyone who comes to something and has told AMPM of an allergy or a need, household by household. */
  async needs(projectId: string): Promise<ComingGuestNeeds[]> {
    const comes = { status: "attending", isInvited: true, deletedAt: null } as const;
    const rows = await this.prisma.guest.findMany({
      where: {
        projectId,
        deletedAt: null,
        OR: [{ allergiesText: { not: null } }, { accessibilityNeeds: { not: null } }],
        attendance: { some: { ...comes, weddingFunction: STANDING } },
      },
      orderBy: [{ household: { name: "asc" } }, { isGroupPrimary: "desc" }, { id: "asc" }],
      select: {
        id: true,
        salutation: true,
        firstName: true,
        lastName: true,
        allergiesText: true,
        accessibilityNeeds: true,
        household: { select: { id: true, name: true } },
        attendance: {
          where: { ...comes, weddingFunction: STANDING },
          orderBy: [
            { weddingFunction: { functionDate: "asc" } },
            { weddingFunction: { startTime: { sort: "asc", nulls: "last" } } },
            { functionId: "asc" },
          ],
          select: { functionId: true },
        },
      },
    });
    return rows.map(({ id: guestId, attendance, ...guest }) => ({
      guestId,
      ...guest,
      comingTo: attendance.map(({ functionId }) => functionId),
    }));
  }
}
