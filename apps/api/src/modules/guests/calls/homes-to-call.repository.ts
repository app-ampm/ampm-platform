import { Injectable } from "@nestjs/common";
import type { GuestCallFigures } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

/** A home with something left to answer, before anything is known of why it is to be called. */
export interface OpenHomeRow {
  readonly id: string;
  readonly name: string;
  readonly hasUnanswered: boolean;
  readonly maybeAt: Date | null;
  readonly hasReplied: boolean;
}

const LISTED = {
  id: true,
  name: true,
  side: true,
  language: true,
  guests: {
    where: { deletedAt: null },
    // The main contact first, then the order in which they were put on the list.
    orderBy: [{ isGroupPrimary: "desc" }, { id: "asc" }],
    select: {
      firstName: true,
      lastName: true,
      ageBand: true,
      phone: true,
      whatsappNumber: true,
    },
  },
  links: {
    where: { revokedAt: null, deletedAt: null },
    select: { lastAccessedAt: true },
    take: 1,
  },
} as const satisfies Prisma.FamilyGroupSelect;

export type ListedHomeRow = Prisma.FamilyGroupGetPayload<{ select: typeof LISTED }>;

type Counted = Omit<GuestCallFigures, "notReached">;

/** The homes of a wedding as those who may have to be called. The caller has shown that it reaches the wedding. */
@Injectable()
export class HomesToCallRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every home with a function nobody answered for, or a maybe. */
  open(projectId: string): Promise<OpenHomeRow[]> {
    return this.prisma.$queryRaw<OpenHomeRow[]>`
      SELECT h.id, h.name, bool_or(a.status = 'no_response') AS "hasUnanswered",
        max(a.responded_at) FILTER (WHERE a.status = 'tentative') AS "maybeAt",
        EXISTS (SELECT 1 FROM rsvp_responses r
          WHERE r.family_group_id = h.id AND r.channel = 'web' AND r.deleted_at IS NULL) AS "hasReplied"
      FROM family_groups h
      JOIN guests g ON g.family_group_id = h.id AND g.deleted_at IS NULL
      JOIN guest_function_attendance a ON a.guest_id = g.id AND a.is_invited AND a.deleted_at IS NULL
        AND a.status IN ('no_response', 'tentative')
      JOIN functions f ON f.id = a.function_id AND f.deleted_at IS NULL AND f.status <> 'cancelled'
      WHERE h.project_id = ${projectId}::uuid AND h.deleted_at IS NULL
      GROUP BY h.id`;
  }

  /** These homes as the list shows them. */
  listed(projectId: string, ids: readonly string[]): Promise<ListedHomeRow[]> {
    return this.prisma.familyGroup.findMany({
      where: { projectId, id: { in: [...ids] }, deletedAt: null },
      select: LISTED,
    });
  }

  /** How the homes on the list answer: who opened their own link, and who replied how. */
  async figures(projectId: string): Promise<Counted> {
    const [row] = await this.prisma.$queryRaw<Counted[]>`
      WITH homes AS (
        SELECT h.id,
          EXISTS (SELECT 1 FROM invitation_recipients m
            WHERE m.family_group_id = h.id AND m.sent_at IS NOT NULL AND m.rsvp_token_id IS NOT NULL
              AND m.deleted_at IS NULL) AS sent,
          EXISTS (SELECT 1 FROM rsvp_tokens t
            WHERE t.family_group_id = h.id AND t.last_accessed_at IS NOT NULL AND t.deleted_at IS NULL) AS opened,
          EXISTS (SELECT 1 FROM rsvp_responses r
            WHERE r.family_group_id = h.id AND r.channel = 'web' AND r.deleted_at IS NULL) AS online,
          EXISTS (SELECT 1 FROM rsvp_responses r
            WHERE r.family_group_id = h.id AND r.channel <> 'web' AND r.deleted_at IS NULL) AS told
        FROM family_groups h
        WHERE h.project_id = ${projectId}::uuid AND h.deleted_at IS NULL
      )
      SELECT (count(*) FILTER (WHERE sent))::int AS "linksSent",
        (count(*) FILTER (WHERE sent AND opened))::int AS "linksOpened",
        (count(*) FILTER (WHERE online))::int AS "repliedOnline",
        (count(*) FILTER (WHERE told AND NOT online))::int AS "repliedToUs"
      FROM homes`;
    return row ?? { linksSent: 0, linksOpened: 0, repliedOnline: 0, repliedToUs: 0 };
  }
}
