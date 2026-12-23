import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_WEDDING_DESIGNS,
  type DesignCreateRequest,
  type DesignDetail,
  type DesignList,
  type DesignPeople,
  type RecordRemoved,
  type DesignUpdateRequest,
} from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { forTheTeam } from "../shown-versions/team-version.view.js";
import { DesignConversations } from "./design-conversations.service.js";
import { picturesOf } from "./design-keys.js";
import { DesignNotices } from "./design-notices.js";
import { DesignOwners } from "./design-owners.service.js";
import { assertInUse, DesignWrites, type DesignAt } from "./design-writes.service.js";
import { DesignsRepository, type DesignData } from "./designs.repository.js";
import { asSent, toDesign, toDesignItem } from "./designs.view.js";

type Tx = Prisma.TransactionClient;

const toData = ({
  brief,
  ...said
}: DesignUpdateRequest): { [Field in keyof DesignData]?: DesignData[Field] | undefined } => ({
  ...said,
  ...(brief !== undefined && { briefText: brief }),
});

/**
 * A wedding's designs (TW-40, AC-09.1, D-336): what each is, what it is for, who works on it, and what AMPM wants of
 * it. Where one stands is its versions' to say (`DesignWrites.stand`), and they are `DesignVersions`.
 */
@Injectable()
export class Designs {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly designs: DesignsRepository,
    private readonly owners: DesignOwners,
    private readonly pictures: RecordPictures,
    private readonly comments: CommentsRepository,
    private readonly conversations: DesignConversations,
    private readonly writes: DesignWrites,
    private readonly notices: DesignNotices,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<DesignList> {
    await this.records.require(principal, access, projectId);
    const rows = forTheTeam(
      await this.designs.list(projectId),
      ({ status }) => status === "archived",
    );
    const shown = rows.flatMap(({ versions }) => currentVersionOf(versions)?.id ?? []);
    const [notes, covers, unanswered] = await Promise.all([
      this.comments.noteCounts("design_version", shown),
      this.pictures.covers("design_version", shown),
      this.conversations.unanswered(principal, projectId, rows),
    ]);
    return { items: rows.map((row) => toDesignItem(row, { notes, covers, unanswered })) };
  }

  async people(principal: Principal, access: Access, projectId: string): Promise<DesignPeople> {
    await this.records.require(principal, access, projectId);
    return { items: await this.owners.choices(principal, projectId) };
  }

  async one(principal: Principal, access: Access, at: DesignAt): Promise<DesignDetail> {
    await this.records.require(principal, access, at.projectId);
    return this.detail(principal, at);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    { brief, ...said }: DesignCreateRequest,
  ): Promise<DesignDetail> {
    await this.records.requireOpen(principal, access, projectId);
    await this.owners.assertChoice(principal, projectId, said.ownerUserId);
    const actorId = staffId(principal);
    const designId = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.designs.count(projectId, tx)) >= MAX_WEDDING_DESIGNS) {
        throw errors.conflict(`A wedding keeps ${MAX_WEDDING_DESIGNS} designs at most`);
      }
      await this.assertFunction(projectId, said.functionId, tx);
      const id = await this.designs.create(projectId, { ...said, briefText: brief }, actorId, tx);
      const after = { ...said, brief };
      await this.writes.record({ projectId, tx }, "design_item", {
        action: "create",
        entityId: id,
        after,
      });
      return id;
    });
    await this.notices.given({ projectId, ownerUserId: said.ownerUserId }, actorId);
    return this.detail(principal, { projectId, designId });
  }

  async update(
    principal: Principal,
    access: Access,
    at: DesignAt,
    request: DesignUpdateRequest,
  ): Promise<DesignDetail> {
    const actorId = staffId(principal);
    const given = await this.writes.on(principal, access, at, async (held) => {
      const { design, projectId, tx } = held;
      assertInUse(design);
      const before = asSent(design);
      const after = { ...before, ...request };
      const isGiven = after.ownerUserId !== before.ownerUserId;
      if (isGiven) await this.owners.assertChoice(principal, projectId, after.ownerUserId);
      if (after.functionId !== before.functionId) {
        await this.assertFunction(projectId, after.functionId, tx);
      }
      await this.designs.update(design.id, toData(after), actorId, tx);
      const event = { action: "update", entityId: design.id, before, after } as const;
      await this.writes.record(held, "design_item", event);
      return isGiven ? { projectId, ownerUserId: after.ownerUserId } : null;
    });
    if (given) await this.notices.given(given, actorId);
    return this.detail(principal, at);
  }

  /** Takes off a design the family was never shown. One they saw is put away instead, and kept. */
  async remove(principal: Principal, access: Access, at: DesignAt): Promise<RecordRemoved> {
    const actorId = staffId(principal);
    await this.writes.on(principal, access, at, async (held) => {
      const { design, tx } = held;
      if (design.versions.some(({ status }) => status !== "draft")) {
        throw errors.conflict("The family was shown this design. Put it away instead.");
      }
      for (const { id } of design.versions) {
        await this.pictures.removeAll(picturesOf(id), actorId, tx);
      }
      await this.designs.update(design.id, { deletedAt: new Date() }, actorId, tx);
      const event = { action: "delete", entityId: design.id, before: asSent(design) } as const;
      await this.writes.record(held, "design_item", event);
    });
    return { id: at.designId };
  }

  /** The design with every version of it; the caller has shown that it reaches the wedding. */
  async detail(principal: Principal, at: DesignAt): Promise<DesignDetail> {
    const { projectId, designId: id } = at;
    const row = await this.designs.find({ id, projectId });
    if (!row) throw errors.notFound();
    const versionIds = row.versions.map((version) => version.id);
    const [notes, pictures, unanswered] = await Promise.all([
      this.comments.noteCounts("design_version", versionIds),
      this.pictures.list("design_version", versionIds),
      this.conversations.unanswered(principal, projectId, [row]),
    ]);
    return toDesign(row, { notes, pictures, unanswered });
  }

  /** One of the wedding's own functions that goes ahead; none is the whole wedding. */
  private async assertFunction(projectId: string, functionId: string | null, tx: Tx) {
    if (functionId === null) return;
    const row = await this.functions.find(projectId, functionId, tx);
    const refuse = (message: string) => errors.validation([{ path: "functionId", message }]);
    if (!row) throw refuse("Choose one of this wedding’s functions");
    if (row.status === "cancelled") throw refuse("This function is cancelled. Choose another");
  }
}
