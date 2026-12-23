import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientVendorOption,
  type ClientVendorOptionList,
  type VendorDecisionRequest,
} from "@ampm/core";

import { ClientWeddingGate } from "../../../policy/client-wedding-gate.js";
import type { Principal } from "../../../policy/principal.types.js";
import { approvesFor } from "../../../policy/wedding-approvers.js";
import { weddingAccess } from "../../../policy/wedding-state.js";
import { MediaService } from "../../media/media.service.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { VendorAnswers } from "./vendor-answers.service.js";
import type { OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";
import { toClientVendorOption } from "./vendor-options.view.js";

/**
 * The vendors a family was shown, and its answers (CP-26, AC-08.1 to AC-08.4, D-330). Everyone on the wedding reads
 * them; those AMPM lets approve for it answer, and one yes or no is the family's. An option that has not been sent is
 * the 404 of one that is not there, and another family's wedding is too.
 */
@Injectable()
export class ClientVendorOptionsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly options: VendorOptionsRepository,
    private readonly answers: VendorAnswers,
    private readonly gate: ClientWeddingGate,
    private readonly media: MediaService,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientVendorOptionList> {
    const mayDecide = await this.mayDecide(principal, projectId);
    return { items: await this.views(await this.options.presented(projectId), mayDecide) };
  }

  async decide(
    principal: Principal,
    { projectId, optionId }: OptionAt,
    { decision, comment }: VendorDecisionRequest,
  ): Promise<ClientVendorOption> {
    await this.weddings.requireOwn(principal, projectId);
    const row = await this.options.find(projectId, optionId);
    if (!row || row.presentedAt === null) throw errors.notFound();
    if (principal.type !== "client" || !approvesFor(principal, projectId)) {
      throw errors.forbidden("Only the people who approve for this wedding can answer this");
    }
    await this.gate.assertWritable(principal, "wedding_workspace", projectId);
    await this.answers.give(
      principal,
      { projectId, optionId },
      {
        decision,
        comment,
        decidedBy: principal.userId,
        recordedBy: null,
        evidenceDocumentId: null,
      },
    );
    const mayDecide = await this.mayDecide(principal, projectId);
    const [view] = await this.views(await this.options.named(projectId, [optionId]), mayDecide);
    if (!view) throw errors.notFound();
    return view;
  }

  /** Whether the reader may answer on this wedding now; the 404 of one that is not there when it isn't theirs. */
  private async mayDecide(principal: Principal, projectId: string): Promise<boolean> {
    const wedding = await this.weddings.requireOwn(principal, projectId);
    return approvesFor(principal, projectId) && weddingAccess(wedding, new Date()) === "active";
  }

  private async views(
    rows: readonly VendorOptionRow[],
    mayDecide: boolean,
  ): Promise<ClientVendorOption[]> {
    const vendorIds = rows.map(({ vendorId }) => vendorId);
    const covers = await this.media.clientCovers("vendor", vendorIds, "client");
    return rows
      .map((row) => toClientVendorOption(row, covers.get(row.vendorId) ?? null, mayDecide))
      .filter((view) => view !== null);
  }
}
