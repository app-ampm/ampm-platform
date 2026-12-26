import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const PHOTO = { id: true, incidentId: true, takenByUserId: true, deletedAt: true } as const;
export type IncidentPhotoRow = Prisma.IncidentPhotoGetPayload<{ select: typeof PHOTO }>;

/** Queries on `incident_photos`: whose photo is of which incident (D-416). The pictures are the media module's. */
@Injectable()
export class IncidentPhotosRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** By the id whoever took it gave it, one that was taken off included: it isn't put back by being sent again. */
  find(id: string, tx: Tx = this.prisma): Promise<IncidentPhotoRow | null> {
    return tx.incidentPhoto.findUnique({ where: { id }, select: PHOTO });
  }

  async add(photo: Prisma.IncidentPhotoUncheckedCreateInput, tx: Tx): Promise<void> {
    await tx.incidentPhoto.create({ data: photo, select: { id: true } });
  }

  async remove(id: string, tx: Tx): Promise<void> {
    await tx.incidentPhoto.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}
