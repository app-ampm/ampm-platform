import { Controller, Get, Header, HttpCode, Patch, Post } from "@nestjs/common";
import {
  hotelDuplicateHintsQuery,
  hotelInfoRequestChangesRequest,
  hotelInfoRequestCorrectionUpdate,
  hotelInfoRequestCreateRequest,
  hotelInfoRequestHistoryQuery,
  hotelInfoRequestListQuery,
  hotelInfoRequestReissueRequest,
  hotelInfoRequestRejectRequest,
  hotelInfoRequestReopenRequest,
  hotelInfoRequestRevokeRequest,
  hotelInfoRequestShareRecordRequest,
  hotelInfoRequestUpdateRequest,
  uuid,
  type HotelDuplicateHints,
  type HotelDuplicateHintsQuery,
  type HotelFormModeView,
  type HotelInfoRequestChangesRequest,
  type HotelInfoRequestCorrectionUpdate,
  type HotelInfoRequestCorrectionView,
  type HotelInfoRequestCreateRequest,
  type HotelInfoRequestDetail,
  type HotelInfoRequestHistoryQuery,
  type HotelInfoRequestLinkIssued,
  type HotelInfoRequestListQuery,
  type HotelInfoRequestPage,
  type HotelInfoRequestReissueRequest,
  type HotelInfoRequestRejectRequest,
  type HotelInfoRequestReopenRequest,
  type HotelInfoRequestRevokeRequest,
  type HotelInfoRequestShareRecordRequest,
  type HotelInfoRequestSubmissionView,
  type DocumentLinkView,
  type HotelInfoRequestUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { HOTEL_DUPLICATE_HINTS, HOTEL_FORM_LINKS } from "../../common/rate-limit/route-limits.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import { CurrentPrincipal, RequirePermission, SelfAudited } from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelInfoRequestContributorsService } from "./hotel-info-request-contributors.service.js";
import { HotelInfoRequestCorrectionsService } from "./hotel-info-request-corrections.service.js";
import { HotelInfoRequestIssueService } from "./hotel-info-request-issue.service.js";
import { HotelInfoRequestReviewService } from "./hotel-info-request-review.service.js";
import { HotelInfoRequestSubmissionService } from "./hotel-info-request-submission.service.js";
import { HotelInfoRequestsService } from "./hotel-info-requests.service.js";

const requestParam = z.object({ id: uuid }).strict();
type RequestParam = z.infer<typeof requestParam>;
const personParam = z.object({ id: uuid, personId: uuid }).strict();
type PersonParam = z.infer<typeof personParam>;
const correctionParam = z.object({ id: uuid, correctionId: uuid }).strict();
type CorrectionParam = z.infer<typeof correctionParam>;
const fileParam = z.object({ id: uuid, fileId: uuid }).strict();
type FileParam = z.infer<typeof fileParam>;
const hotelParam = z.object({ hotelId: uuid }).strict();
type HotelParam = z.infer<typeof hotelParam>;

/** Keeps an answer that carries a link out of every cache: it is shown once. */
const NO_STORE = ["Cache-Control", "no-store"] as const;

/**
 * Hotel information requests, the staff side (D-188 §3; plan §7.2), under the `hotels-admin` prefix and
 * keyed `hotels.info_requests.*` (permission-matrix §5.3: SA and HT create, read and update, SM and PM
 * read; anyone else is answered 404). The duplicate hints' path avoids `hotels/:hotelId`, which would
 * otherwise capture it. Every change is audited in its service's transaction, and issuing, reissuing and
 * recording a share with the action `share`; the link is answered only by create and reissue, which a
 * member of staff calls at most 30 times in ten minutes, and is never in an audit image, a log or an
 * event. The duplicate hints, asked as staff type, are limited to 60 a minute. The read-only review's
 * moves (plan §4.6) — claim, release, request changes, reject, reopen, and removing a contributor — and
 * marking a correction done (D-272) are audited the same way; reject takes
 * `hotels.info_requests.approve`, the others `.update`.
 */
@Controller("hotels-admin")
export class HotelInfoRequestsController {
  constructor(
    private readonly requests: HotelInfoRequestsService,
    private readonly issue: HotelInfoRequestIssueService,
    private readonly review: HotelInfoRequestReviewService,
    private readonly contributors: HotelInfoRequestContributorsService,
    private readonly corrections: HotelInfoRequestCorrectionsService,
    private readonly submissions: HotelInfoRequestSubmissionService,
  ) {}

  @Get("hotel-duplicate-hints")
  @RequirePermission("hotels.info_requests.create")
  @RateLimit(HOTEL_DUPLICATE_HINTS)
  duplicateHints(
    @ZodQuery(hotelDuplicateHintsQuery) query: HotelDuplicateHintsQuery,
  ): Promise<HotelDuplicateHints> {
    return this.requests.duplicateHints(query);
  }

  /**
   * The hotel form's mode alone, read fresh: the Send request and Invite sheets show what "Email it" will
   * do before staff send. Every reader of the requests may see it; a read, so neither audited nor limited
   * (only staff hold the key).
   */
  @Get("hotel-form-mode")
  @RequirePermission("hotels.info_requests.read")
  formMode(): Promise<HotelFormModeView> {
    return this.requests.formMode();
  }

  @Post("info-requests")
  @RequirePermission("hotels.info_requests.create")
  @RateLimit(HOTEL_FORM_LINKS)
  @HttpCode(201)
  @Header(...NO_STORE)
  @SelfAudited()
  create(
    @ZodBody(hotelInfoRequestCreateRequest) body: HotelInfoRequestCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestLinkIssued> {
    return this.issue.create(body, principal);
  }

  @Get("info-requests")
  @RequirePermission("hotels.info_requests.read")
  list(
    @ZodQuery(hotelInfoRequestListQuery) query: HotelInfoRequestListQuery,
  ): Promise<HotelInfoRequestPage> {
    return this.requests.list(query);
  }

  @Get("info-requests/:id")
  @RequirePermission("hotels.info_requests.read")
  get(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.requests.get(params.id, principal);
  }

  @Post("info-requests/:id/files/:fileId/link")
  @RequirePermission("hotels.info_requests.read")
  @HttpCode(201)
  @SelfAudited()
  fileLink(
    @ZodParams(fileParam) params: FileParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<DocumentLinkView> {
    return this.submissions.fileLink(params.id, params.fileId, principal);
  }

  @Get("info-requests/:id/submission")
  @RequirePermission("hotels.info_requests.read")
  submission(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestSubmissionView> {
    return this.submissions.read(params.id, principal);
  }

  @Patch("info-requests/:id")
  @RequirePermission("hotels.info_requests.update")
  @SelfAudited()
  update(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestUpdateRequest) body: HotelInfoRequestUpdateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.requests.update(params.id, body, principal);
  }

  @Post("info-requests/:id/reissue")
  @RequirePermission("hotels.info_requests.update")
  @RateLimit(HOTEL_FORM_LINKS)
  @HttpCode(200)
  @Header(...NO_STORE)
  @SelfAudited()
  reissue(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestReissueRequest) body: HotelInfoRequestReissueRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestLinkIssued> {
    return this.issue.reissue(params.id, body, principal);
  }

  @Post("info-requests/:id/share-record")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  recordShare(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestShareRecordRequest) body: HotelInfoRequestShareRecordRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.requests.recordShare(params.id, body, principal);
  }

  @Post("info-requests/:id/revoke")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  revoke(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestRevokeRequest) body: HotelInfoRequestRevokeRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.requests.revoke(params.id, body, principal);
  }

  @Post("info-requests/:id/claim")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  claim(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.review.claim(params.id, principal);
  }

  @Post("info-requests/:id/release")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  release(
    @ZodParams(requestParam) params: RequestParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.review.release(params.id, principal);
  }

  @Post("info-requests/:id/request-changes")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  requestChanges(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestChangesRequest) body: HotelInfoRequestChangesRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.review.requestChanges(params.id, body, principal);
  }

  @Post("info-requests/:id/reject")
  @RequirePermission("hotels.info_requests.approve")
  @HttpCode(200)
  @SelfAudited()
  reject(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestRejectRequest) body: HotelInfoRequestRejectRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.review.reject(params.id, body, principal);
  }

  @Post("info-requests/:id/reopen")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  reopen(
    @ZodParams(requestParam) params: RequestParam,
    @ZodBody(hotelInfoRequestReopenRequest) body: HotelInfoRequestReopenRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.review.reopen(params.id, body, principal);
  }

  @Post("info-requests/:id/people/:personId/revoke")
  @RequirePermission("hotels.info_requests.update")
  @HttpCode(200)
  @SelfAudited()
  removeContributor(
    @ZodParams(personParam) params: PersonParam,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.contributors.remove(params.id, params.personId, principal);
  }

  @Patch("info-requests/:id/corrections/:correctionId")
  @RequirePermission("hotels.info_requests.update")
  @SelfAudited()
  updateCorrection(
    @ZodParams(correctionParam) params: CorrectionParam,
    @ZodBody(hotelInfoRequestCorrectionUpdate) body: HotelInfoRequestCorrectionUpdate,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelInfoRequestCorrectionView> {
    return this.corrections.setHandled(params.id, params.correctionId, body.isHandled, principal);
  }

  @Get("hotels/:hotelId/info-requests")
  @RequirePermission("hotels.info_requests.read")
  history(
    @ZodParams(hotelParam) params: HotelParam,
    @ZodQuery(hotelInfoRequestHistoryQuery) query: HotelInfoRequestHistoryQuery,
  ): Promise<HotelInfoRequestPage> {
    return this.requests.history(params.hotelId, query);
  }
}
