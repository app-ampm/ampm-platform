import { Injectable } from "@nestjs/common";
import {
  errors,
  vendorWorkKey,
  type ClientVendorOption,
  type ClientVendorOptionList,
  type ClientVendorWork,
  type VendorDecision,
  type VendorDecisionRequest,
  type VendorNoneRequest,
} from "@ampm/core";

import { ClientWeddingGate } from "../../../policy/client-wedding-gate.js";
import type { Principal } from "../../../policy/principal.types.js";
import { approvesFor } from "../../../policy/wedding-approvers.js";
import { weddingAccess } from "../../../policy/wedding-state.js";
import { MediaService } from "../../media/media.service.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { SAMPLE_DECIDER } from "../../projects/sample-team.js";
import { VendorAnswers } from "./vendor-answers.service.js";
import { VendorContactSharing } from "./vendor-contact-sharing.service.js";
import type { OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";
import { toClientVendorOption } from "./vendor-options.view.js";

/** The sample wedding's answers are written by the demo's own login; its reader is told of the invented family. */
const inTheSample = (view: ClientVendorOption): ClientVendorOption => ({
  ...view,
  answer: view.answer && {
    ...view.answer,
    decidedBy: { ...view.answer.decidedBy, name: SAMPLE_DECIDER },
  },
});

/**
 * The vendors a family was shown, and its answers (CP-26, AC-08.1 to AC-08.4, D-330, D-333). Everyone on the wedding
 * reads them; those AMPM lets approve for it answer, and one yes or no is the family's. An option that has not been
 * sent is the 404 of one that is not there, and another family's wedding is too. A demo prospect reads the sample
 * wedding's (permission-matrix §6).
 */
@Injectable()
export class ClientVendorOptionsService {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly options: VendorOptionsRepository,
    private readonly answers: VendorAnswers,
    private readonly gate: ClientWeddingGate,
    private readonly media: MediaService,
    private readonly sharing: VendorContactSharing,
  ) {}

  async list(principal: Principal, projectId: string): Promise<ClientVendorOptionList> {
    const mayDecide = await this.mayDecide(principal, projectId);
    const items = await this.views(await this.options.presented(projectId), mayDecide);
    return { items: principal.type === "demo" ? items.map(inTheSample) : items };
  }

  /** The pictures and film of a vendor's work that are cleared for clients (GP-20). */
  async work(principal: Principal, { projectId, optionId }: OptionAt): Promise<ClientVendorWork> {
    await this.weddings.requireOwn(principal, projectId);
    const [row] = await this.shown(projectId, [optionId]);
    const vendorId = row?.vendorId;
    if (vendorId === undefined) throw errors.notFound();
    const [gallery, videos] = await Promise.all([
      this.media.clientGallery("vendor", vendorId, "client"),
      this.media.clientVideos("vendor", vendorId, "client"),
    ]);
    return { gallery: [...gallery], videos: [...videos] };
  }

  async decide(
    principal: Principal,
    { projectId, optionId }: OptionAt,
    request: VendorDecisionRequest,
  ): Promise<ClientVendorOption> {
    await this.weddings.requireOwn(principal, projectId);
    await this.shown(projectId, [optionId]);
    const [view] = await this.settle(principal, projectId, [optionId], request);
    if (!view) throw errors.notFound();
    return view;
  }

  /** None of the vendors sent for a work suits them: each is turned down with the same words, or none is (D-333). */
  async none(
    principal: Principal,
    projectId: string,
    { optionIds, comment }: VendorNoneRequest,
  ): Promise<ClientVendorOptionList> {
    await this.weddings.requireOwn(principal, projectId);
    const rows = await this.shown(projectId, optionIds);
    const works = rows.map(({ category, weddingFunction }) =>
      vendorWorkKey({ category, function: weddingFunction }),
    );
    if (new Set(works).size > 1) {
      const message = "Choose vendors offered for the same work";
      throw errors.validation([{ path: "optionIds", message }]);
    }
    const said = { decision: "declined", comment } as const;
    return { items: await this.settle(principal, projectId, optionIds, said) };
  }

  /** The answer of somebody who approves for this wedding, while it takes answers. */
  private async settle(
    principal: Principal,
    projectId: string,
    optionIds: readonly string[],
    said: { readonly decision: VendorDecision; readonly comment: string | null },
  ): Promise<ClientVendorOption[]> {
    if (principal.type !== "client" || !approvesFor(principal, projectId)) {
      throw errors.forbidden("Only the people who approve for this wedding can answer this");
    }
    await this.gate.assertWritable(principal, "wedding_workspace", projectId);
    const answer = { ...said, decidedBy: principal.userId };
    const themselves = { recordedBy: null, evidenceDocumentId: null };
    await this.answers.giveAll(principal, { projectId, optionIds }, { ...answer, ...themselves });
    const mayDecide = await this.mayDecide(principal, projectId);
    return this.views(await this.options.named(projectId, optionIds), mayDecide);
  }

  /** Every one of these, all of them sent to the family; the 404 of one that is not there when one is not. */
  private async shown(projectId: string, optionIds: readonly string[]): Promise<VendorOptionRow[]> {
    const rows = await this.options.named(projectId, optionIds);
    const isAll = rows.length === optionIds.length;
    if (!isAll || rows.some(({ presentedAt }) => presentedAt === null)) throw errors.notFound();
    return rows;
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
    const [covers, contacts] = await Promise.all([
      this.media.clientCovers("vendor", vendorIds, "client"),
      this.sharing.shared(rows),
    ]);
    return rows
      .map((row) =>
        toClientVendorOption(row, {
          coverUrl: covers.get(row.vendorId) ?? null,
          mayDecide,
          contact: contacts.get(row.id),
        }),
      )
      .filter((view) => view !== null);
  }
}
