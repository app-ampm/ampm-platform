import { Injectable } from "@nestjs/common";
import {
  errors,
  INCIDENT_PHOTO_MAX_BYTES,
  MAX_INCIDENT_PHOTOS,
  type IncidentPhotoSent,
  type WeddingIncidents,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { byOurClock, whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { PictureOwner } from "../media/record-pictures.repository.js";
import { RecordPhotos } from "../media/record-photos.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { IncidentBoard } from "./incident-board.service.js";
import { INCIDENTS } from "./incident-keys.js";
import { IncidentPhotosRepository, type IncidentPhotoRow } from "./incident-photos.repository.js";
import type { IncidentAt } from "./incident-record.service.js";
import { IncidentsRepository } from "./incidents.repository.js";

export interface PhotoAt extends IncidentAt {
  readonly photoId: string;
}

const TOO_MANY = `An incident holds ${MAX_INCIDENT_PHOTOS} photos at most`;
const SOMEBODY_ELSE = "Somebody else is signed in on this phone now";
const NOT_YOURS = "Whoever took it takes it off, or whoever runs the wedding";

const ownerOf = ({ incidentId }: IncidentAt): PictureOwner => ({
  ownerType: "incident",
  ownerId: incidentId,
});

/**
 * What was photographed of an incident (D-416): by anybody who may write about it, for the team alone. A photo has the
 * id it got where it was taken, so that one sent twice after a bad signal is there once.
 */
@Injectable()
export class IncidentPhotos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly incidents: IncidentsRepository,
    private readonly photos: IncidentPhotosRepository,
    private readonly kept: RecordPhotos,
    private readonly pictures: RecordPictures,
    private readonly board: IncidentBoard,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    at: PhotoAt,
    { takenAt, sentAt, madeBy }: IncidentPhotoSent,
    bytes: Buffer,
  ): Promise<WeddingIncidents> {
    const { projectId, incidentId, photoId } = at;
    const actorId = staffId(principal);
    // It stays on the phone, for whoever took it.
    if (madeBy !== actorId) throw errors.unavailable(SOMEBODY_ELSE);
    await this.records.requireOpen(principal, access, projectId);
    // Before anything is made of the bytes; asked again once the wedding is held.
    if (await this.isWanted(at, actorId)) {
      const now = new Date();
      const taken = whenItHappened(byOurClock(takenAt, sentAt, now), now);
      const photo = { id: photoId, incidentId, takenAt: taken, takenByUserId: actorId };
      const picture = { id: photoId, owner: ownerOf(at), projectId, bytes, actorId };
      await this.kept.keep({ ...picture, capBytes: INCIDENT_PHOTO_MAX_BYTES }, async (tx) => {
        await this.records.hold(projectId, tx);
        if (!(await this.isWanted(at, actorId, tx))) return false;
        await this.photos.add(photo, tx);
        return true;
      });
    }
    return this.board.read(projectId);
  }

  /** Whoever took one takes it off again, and so does whoever runs the wedding. */
  async remove(principal: Principal, access: Access, at: PhotoAt): Promise<WeddingIncidents> {
    const { projectId, photoId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const runsIt = can(toPolicyPrincipal(principal), `${INCIDENTS}.update`, { projectId });
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const { takenByUserId } = await this.requirePhoto(at, tx);
      if (!runsIt && takenByUserId !== actorId) throw errors.forbidden(NOT_YOURS);
      await this.photos.remove(photoId, tx);
      await this.pictures.remove(ownerOf(at), photoId, actorId, tx);
    });
    return this.board.read(projectId);
  }

  /** Whether it is still to be kept: false for one that was sent before. */
  private async isWanted(
    at: PhotoAt,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const incident = await this.incidents.find(at, tx);
    if (!incident) throw errors.notFound();
    const known = await this.photos.find(at.photoId, tx);
    if (known) {
      const isSame = known.incidentId === at.incidentId && known.takenByUserId === actorId;
      if (!isSame) throw errors.notFound();
      return false;
    }
    if (incident.photos.length >= MAX_INCIDENT_PHOTOS) throw errors.conflict(TOO_MANY);
    return true;
  }

  private async requirePhoto(at: PhotoAt, tx: Prisma.TransactionClient): Promise<IncidentPhotoRow> {
    const incident = await this.incidents.find(at, tx);
    const photo = incident && (await this.photos.find(at.photoId, tx));
    if (photo?.incidentId !== at.incidentId || photo.deletedAt !== null) throw errors.notFound();
    return photo;
  }
}
