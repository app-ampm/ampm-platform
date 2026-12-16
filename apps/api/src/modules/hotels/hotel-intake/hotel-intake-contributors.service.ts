import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelIntakeContributor,
  type HotelIntakeContributorCorrection,
  type HotelIntakeContributorExport,
  type HotelIntakeContributorMask,
  type HotelIntakeContributorMasked,
  type HotelIntakeContributorPage,
  type HotelIntakeContributorQuery,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import {
  HotelIntakeContributorsRepository,
  type ContributorRow,
} from "./hotel-intake-contributors.repository.js";
import { contributorExport, contributorView } from "./hotel-intake-contributors.view.js";
import { HotelIntakeMaskRepository } from "./hotel-intake-mask.repository.js";

/** The audit's entity for a contributor's row. */
export const CONTRIBUTOR_ENTITY = "hotel_info_request_person";

const NO_SUCH_CONTRIBUTOR = "No such contributor";
const ALREADY_MASKED = "This contributor is masked: their details are gone and cannot be changed";

/** A contributor that exists and is not masked, read under its lock. */
async function lockedLive(
  repo: HotelIntakeContributorsRepository,
  id: string,
  tx: Prisma.TransactionClient,
): Promise<ContributorRow> {
  await repo.lock(id, tx);
  const row = await repo.find(id, tx);
  if (!row) throw errors.notFound(NO_SUCH_CONTRIBUTOR);
  if (row.maskedAt) throw errors.conflict(ALREADY_MASKED);
  return row;
}

/**
 * The Super Admin's contributor-privacy tool (Slice 14c, D-201; plan §4.9 and decision 20): find
 * contributors by name or mobile; export what AMPM holds about one (audited `export`); correct a name,
 * designation or mobile (audited `update`, field names only); or mask one (audited `update` with the
 * reason and what was cleared), which cannot be undone. A masked contributor is removed from their request
 * and their sessions end. Routes are the Super Admin's alone (`admin.hotel_form_contributors.*`).
 */
@Injectable()
export class HotelIntakeContributorsService {
  constructor(
    private readonly repo: HotelIntakeContributorsRepository,
    private readonly masking: HotelIntakeMaskRepository,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  async search(query: HotelIntakeContributorQuery): Promise<HotelIntakeContributorPage> {
    const rows = await this.repo.search(query.q, query.limit, query.cursor);
    const items = rows.slice(0, query.limit);
    const nextCursor = rows.length > query.limit ? (items.at(-1)?.id ?? null) : null;
    return { items: items.map(contributorView), nextCursor };
  }

  async export(id: string): Promise<HotelIntakeContributorExport> {
    const row = await this.repo.find(id);
    if (!row) throw errors.notFound(NO_SUCH_CONTRIBUTOR);
    const holdings = await this.repo.holdings(id);
    const result = contributorExport(row, holdings, new Date());
    await this.audit.record({
      action: "export",
      entityType: CONTRIBUTOR_ENTITY,
      entityId: id,
      after: {
        consents: result.consents.length,
        challenges: result.challenges.length,
        corrections: result.corrections.length,
        events: result.events.length,
      },
    });
    return result;
  }

  async correct(
    id: string,
    body: HotelIntakeContributorCorrection,
    principal: Principal,
  ): Promise<HotelIntakeContributor> {
    const by = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      const row = await lockedLive(this.repo, id, tx);
      if (body.phone && (await this.repo.phoneTaken(row.requestId, body.phone, id, tx))) {
        throw errors.conflict("Another person on this request already has that mobile");
      }
      await this.repo.correct(id, body, by, tx);
      const fields = Object.keys(body).sort();
      await this.audit.record(
        { action: "update", entityType: CONTRIBUTOR_ENTITY, entityId: id, after: { fields } },
        tx,
      );
    });
    return this.view(id);
  }

  async mask(
    id: string,
    body: HotelIntakeContributorMask,
    principal: Principal,
  ): Promise<HotelIntakeContributorMasked> {
    const by = staffId(principal);
    const cleared = await this.prisma.$transaction(async (tx) => {
      const row = await lockedLive(this.repo, id, tx);
      const counts = await this.masking.mask(row, by, new Date(), tx);
      await this.audit.record(
        {
          action: "update",
          entityType: CONTRIBUTOR_ENTITY,
          entityId: id,
          after: { masked: true, reason: body.reason, cleared: counts },
          maskImages: false,
        },
        tx,
      );
      return counts;
    });
    return { contributor: await this.view(id), cleared };
  }

  private async view(id: string): Promise<HotelIntakeContributor> {
    const row = await this.repo.find(id);
    if (!row) throw errors.notFound(NO_SUCH_CONTRIBUTOR);
    return contributorView(row);
  }
}
