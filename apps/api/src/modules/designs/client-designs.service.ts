import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientApproval,
  type ClientDesignDetail,
  type ClientDesignList,
} from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import { ClientApprovalsService } from "../approvals/client-approvals.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import {
  forTheFamily,
  inTheSample,
  toClientDesign,
  toClientDesignItem,
  toShown,
} from "./client-designs.view.js";
import type { DesignAt } from "./design-writes.service.js";
import { DesignsRepository } from "./designs.repository.js";

const VERSION = "design_version";

const audienceOf = ({ type }: Principal) => (type === "demo" ? "demo" : "client");

/**
 * The designs a family was shown (CP-28, CP-29, AC-09.1, D-337): every version of each that AMPM did not take back,
 * with its pictures and what they said. Everyone on the wedding reads them; those AMPM lets approve for it answer,
 * through the approval that comes with the version. One they were shown nothing of, or that was put away, is the 404 of
 * one that is not there, and another family's wedding is too. A demo prospect reads the sample wedding's
 * (permission-matrix §6).
 */
@Injectable()
export class ClientDesigns {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly designs: DesignsRepository,
    private readonly pictures: RecordPictures,
    private readonly approvals: ClientApprovalsService,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientDesignList> {
    await this.weddings.requireOwn(principal, projectId);
    const rows = await this.designs.shown(projectId);
    const shown = rows.map(toShown).filter((design) => design !== null);
    const covers = await this.pictures.shown(
      VERSION,
      shown.map(({ current }) => current.fields.id),
      audienceOf(principal),
      { isFirst: true },
    );
    const items = shown
      .map((design) => toClientDesignItem(design, covers))
      .filter((item) => item !== null);
    const read = principal.type === "demo" ? items.map(sampleItem) : items;
    return { items: forTheFamily(read) };
  }

  async get(principal: Principal, { projectId, designId }: DesignAt): Promise<ClientDesignDetail> {
    const wedding = await this.weddings.requireOwn(principal, projectId);
    const row = await this.designs.find({ id: designId, projectId, clientVisible: true });
    const shown = row && toShown(row);
    if (!shown) throw errors.notFound();
    const versionIds = shown.versions.map(({ fields }) => fields.id);
    const [pictures, approval] = await Promise.all([
      this.pictures.shown(VERSION, versionIds, audienceOf(principal)),
      this.question(principal, shown.current.row.approvalId),
    ]);
    const isUnderWay = weddingAccess(wedding, new Date()) === "active";
    const mayComment = principal.type === "client" && isUnderWay;
    const design = toClientDesign(shown, { pictures, approval, mayComment });
    if (principal.type !== "demo") return design;
    return { ...design, versions: design.versions.map(inTheSample) };
  }

  /** What they are asked about the version it stands at. The sample wedding's question is nobody's to answer. */
  private async question(
    principal: Principal,
    approvalId: string | null,
  ): Promise<ClientApproval | null> {
    if (principal.type !== "client" || approvalId === null) return null;
    const [approval] = await this.approvals.ofRecords(principal, [approvalId]);
    return approval ?? null;
  }
}

const sampleItem = (item: ClientDesignList["items"][number]) => ({
  ...item,
  current: inTheSample(item.current),
});
