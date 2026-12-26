import { Injectable } from "@nestjs/common";
import type { FeedbackRequest, GalleryLink } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const FEEDBACK = {
  id: true,
  rating: true,
  keepDoing: true,
  mayQuote: true,
  submittedAt: true,
  submitter: { select: { name: true } },
} as const satisfies Prisma.ClientFeedbackSelect;

export type FeedbackRow = Prisma.ClientFeedbackGetPayload<{ select: typeof FEEDBACK }>;

/** Queries on `wedding_galleries` and `client_feedback`. The caller has shown that it reaches the wedding. */
@Injectable()
export class AfterwardsRepository {
  constructor(private readonly prisma: PrismaService) {}

  gallery(projectId: string, tx: Tx = this.prisma): Promise<GalleryLink | null> {
    return tx.weddingGallery.findUnique({
      where: { projectId, deletedAt: null },
      select: { url: true, note: true },
    });
  }

  /** The wedding is held, so there is one of it. */
  async saveGallery(
    projectId: string,
    gallery: GalleryLink,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.weddingGallery.upsert({
      where: { projectId },
      create: { projectId, ...gallery, createdBy: actorId, updatedBy: actorId },
      update: { ...gallery, updatedBy: actorId, deletedAt: null },
    });
  }

  async dropGallery(projectId: string, updatedBy: string, tx: Tx): Promise<void> {
    const data = { deletedAt: new Date(), updatedBy };
    await tx.weddingGallery.update({ where: { projectId }, data });
  }

  /** What the family told AMPM, the newest first. */
  feedback(projectId: string): Promise<FeedbackRow[]> {
    return this.prisma.clientFeedback.findMany({
      where: { projectId },
      orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
      select: FEEDBACK,
    });
  }

  /** What one of them told; null until they do. */
  feedbackOf(
    projectId: string,
    submittedBy: string,
    tx: Tx = this.prisma,
  ): Promise<FeedbackRow | null> {
    return tx.clientFeedback.findUnique({
      where: { projectId_submittedBy: { projectId, submittedBy } },
      select: FEEDBACK,
    });
  }

  tell(
    projectId: string,
    submittedBy: string,
    { rating, keepDoing, mayQuote }: FeedbackRequest,
    tx: Tx,
  ): Promise<FeedbackRow> {
    return tx.clientFeedback.create({
      data: { projectId, submittedBy, rating, keepDoing, mayQuote },
      select: FEEDBACK,
    });
  }
}
