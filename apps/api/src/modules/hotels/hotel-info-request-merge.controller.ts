import { Controller, HttpCode, Post, Put } from "@nestjs/common";
import {
  hotelChannelConfirmRequest,
  hotelMergeRequest,
  hotelReviewDraftRequest,
  uuid,
  type HotelChannelConfirmRequest,
  type HotelMergePreview,
  type HotelMergeRequest,
  type HotelMergeSummary,
  type HotelReviewDraftRequest,
} from "@ampm/core";
import { z } from "zod";

import { ZodBody, ZodParams } from "../../common/zod.js";
import {
  AuditExempt,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelInfoRequestMergeReviewService } from "./hotel-info-request-merge-review.service.js";
import { HotelInfoRequestMergeService } from "./hotel-info-request-merge.service.js";

const requestParam = z.object({ id: uuid }).strict();
type RequestParam = z.infer<typeof requestParam>;
const contactParam = z
  .object({ id: uuid, rowRef: z.coerce.number().int().min(0).max(99) })
  .strict();
type ContactParam = z.infer<typeof contactParam>;

/**
 * The merge of a hotel information request, the staff side (D-198; plan §7.2), under `hotels-admin`:
 * merge-preview reads the plan (`hotels.info_requests.read`, and the full view in the service), the review
 * draft and a contact channel's confirmation are changes (`.update`), and the merge itself needs
 * `.approve` plus every catalogue key it writes (checked in the service). Each change is audited in its
 * service's transaction; the preview writes nothing.
 */
@Controller("hotels-admin")
export class HotelInfoRequestMergeController {
  constructor(
    private readonly review: HotelInfoRequestMergeReviewService,
    private readonly merges: HotelInfoRequestMergeService,
  ) {}

  @Post("info-requests/:id/merge-preview")
  @RequirePermission("hotels.info_requests.read")
  @HttpCode(200)
  @AuditExempt("A read: plans the merge and writes nothing")
  preview(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelMergePreview> {
    return this.review.preview(params.id, principal);
  }

  @Put("info-requests/:id/review-draft")
  @RequirePermission("hotels.info_requests.update")
  @SelfAudited()
  saveDraft(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelReviewDraftRequest) body: HotelReviewDraftRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelMergePreview> {
    return this.review.saveDraft(params.id, body, principal);
  }

  @Post("info-requests/:id/contacts/:rowRef/confirm-channel")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  confirmChannel(
    @ZodParams(contactParam) params: ContactParam,
    @ZodBody(hotelChannelConfirmRequest) body: HotelChannelConfirmRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelMergePreview> {
    return this.review.confirmChannel(params.id, params.rowRef, body, principal);
  }

  @Post("info-requests/:id/merge")
  @RequirePermission("hotels.info_requests.approve")
  @HttpCode(200)
  @SelfAudited()
  merge(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelMergeRequest) body: HotelMergeRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelMergeSummary> {
    return this.merges.merge(params.id, body, principal);
  }
}
