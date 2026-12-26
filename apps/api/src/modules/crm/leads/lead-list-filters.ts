import type { LeadStatus } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";

/** The pipeline's filters (TW-10, D-234), as the repository's list takes them. */
export interface LeadListFilters {
  readonly status?: LeadStatus | undefined;
  readonly ownerUserId?: string | undefined;
  readonly unassigned?: boolean | undefined;
  readonly source?: string | undefined;
  readonly destinationId?: string | undefined;
  /** Tentative wedding dates overlapping this range; a lead without dates is left out. */
  readonly weddingFrom?: string | undefined;
  readonly weddingTo?: string | undefined;
  readonly q?: string | undefined;
}

const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/**
 * The wedding-date overlap: a lead's tentative range [from, to] (to defaulting to from) meets the
 * filter's range. A lead with no dates matches neither bound.
 */
function weddingOverlap(filters: LeadListFilters): Prisma.LeadWhereInput[] {
  const clauses: Prisma.LeadWhereInput[] = [];
  if (filters.weddingFrom) {
    const from = day(filters.weddingFrom);
    clauses.push({
      OR: [
        { tentativeDateTo: { gte: from } },
        { tentativeDateTo: null, tentativeDateFrom: { gte: from } },
      ],
    });
  }
  if (filters.weddingTo) clauses.push({ tentativeDateFrom: { lte: day(filters.weddingTo) } });
  return clauses;
}

function search(q: string): Prisma.LeadWhereInput {
  return {
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ],
  };
}

/** The `where` of a pipeline list: live leads that still say who they are from, narrowed by each filter given. */
export function leadListWhere(filters: LeadListFilters): Prisma.LeadWhereInput {
  const and: Prisma.LeadWhereInput[] = [{ deletedAt: null, erasedAt: null }];
  if (filters.status) and.push({ status: filters.status });
  if (filters.ownerUserId) and.push({ ownerUserId: filters.ownerUserId });
  if (filters.unassigned) and.push({ ownerUserId: null });
  if (filters.source) and.push({ source: { sourceKey: filters.source } });
  if (filters.destinationId) and.push({ destinationId: filters.destinationId });
  and.push(...weddingOverlap(filters));
  if (filters.q) and.push(search(filters.q));
  return { AND: and };
}
