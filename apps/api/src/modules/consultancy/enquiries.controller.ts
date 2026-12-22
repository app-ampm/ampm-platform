import { Controller, Get, HttpCode, Patch, Post } from "@nestjs/common";
import {
  hotelEnquiryEventCreateRequest,
  hotelEnquiryListQuery,
  hotelEnquiryStaffCreateRequest,
  hotelEnquiryStaffUpdateRequest,
  hotelEnquiryStatusUpdateRequest,
  uuid,
  type HotelEnquiryAssignee,
  type HotelEnquiryClientDetailView,
  type HotelEnquiryEventCreateRequest,
  type HotelEnquiryEventView,
  type HotelEnquiryListQuery,
  type HotelEnquiryPipelineView,
  type HotelEnquiryStaffCreateRequest,
  type HotelEnquiryStaffCreateResponse,
  type HotelEnquiryStaffDetailView,
  type HotelEnquiryStaffPage,
  type HotelEnquiryStaffUpdateRequest,
  type HotelEnquiryStaffView,
  type HotelEnquiryStatusUpdateRequest,
} from "@ampm/core";
import { z } from "zod";

import type { Access } from "../../common/request-context.js";
import { ZodBody, ZodParams, ZodQuery } from "../../common/zod.js";
import {
  CurrentAccess,
  CurrentPrincipal,
  RequirePermission,
  SelfAudited,
} from "../../policy/decorators.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiriesService } from "./enquiries.service.js";
import { EnquiryAssignmentService } from "./enquiry-assignment.js";
import { EnquiryPipelineService } from "./enquiry-pipeline.js";
import { EnquiryStaffCreate } from "./enquiry-staff-create.service.js";
import { EnquiryTimeline } from "./enquiry-timeline.service.js";

const enquiryParam = z.object({ enquiryId: uuid });

/**
 * The Hotel-team enquiry workspace (TW-26, API-first). Every route is keyed on `consultancy.enquiries.*`
 * and scoped through `@CurrentAccess`: a Project Manager reads the enquiries of their own weddings
 * (D-304). The status/update/event writes self-audit inside their service
 * transaction. The polished screen follows design approvals (build-plan 20–24).
 */
@Controller("consultancy-admin")
export class EnquiriesController {
  constructor(
    private readonly enquiries: EnquiriesService,
    private readonly pipelineCounts: EnquiryPipelineService,
    private readonly assignment: EnquiryAssignmentService,
    private readonly staffCreate: EnquiryStaffCreate,
    private readonly timeline: EnquiryTimeline,
  ) {}

  /**
   * Open a hotel enquiry for a client (D-229): §7 `draft → submitted` on the client's behalf, SM or HT.
   * 201 with the enquiry, `existing` when it is the account's open one for that hotel; audited in the service.
   */
  @Post("enquiries")
  @HttpCode(201)
  @RequirePermission("consultancy.enquiries.create")
  @SelfAudited()
  create(
    @ZodBody(hotelEnquiryStaffCreateRequest) body: HotelEnquiryStaffCreateRequest,
    @CurrentPrincipal() principal: Principal,
  ): Promise<HotelEnquiryStaffCreateResponse> {
    return this.staffCreate.create(principal, body);
  }

  @Get("enquiries")
  @RequirePermission("consultancy.enquiries.read", { acrossProjects: true })
  list(
    @ZodQuery(hotelEnquiryListQuery) query: HotelEnquiryListQuery,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryStaffPage> {
    return this.enquiries.list(principal, access, query);
  }

  /** Declared before `enquiries/:enquiryId`, so "pipeline" is never read as an id. */
  @Get("enquiries/pipeline")
  @RequirePermission("consultancy.enquiries.read", { acrossProjects: true })
  pipeline(
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryPipelineView> {
    return this.pipelineCounts.pipeline(principal, access);
  }

  /**
   * Who an enquiry can be handed to: the owner picker's options. Keyed on the update grant, since only
   * someone who may reassign an enquiry needs the list. Declared before `enquiries/:enquiryId`.
   */
  @Get("enquiries/assignees")
  @RequirePermission("consultancy.enquiries.update")
  assignees(): Promise<HotelEnquiryAssignee[]> {
    return this.assignment.assignees();
  }

  @Get("enquiries/:enquiryId")
  @RequirePermission("consultancy.enquiries.read", { acrossProjects: true })
  get(
    @ZodParams(enquiryParam) params: { enquiryId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryStaffDetailView> {
    return this.enquiries.get(principal, access, params.enquiryId);
  }

  @Get("enquiries/:enquiryId/preview")
  @RequirePermission("consultancy.enquiries.read")
  preview(
    @ZodParams(enquiryParam) params: { enquiryId: string },
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryClientDetailView> {
    return this.enquiries.previewAsClient(principal, access, params.enquiryId);
  }

  @Patch("enquiries/:enquiryId/status")
  @RequirePermission("consultancy.enquiries.update")
  @SelfAudited()
  transition(
    @ZodParams(enquiryParam) params: { enquiryId: string },
    @ZodBody(hotelEnquiryStatusUpdateRequest) body: HotelEnquiryStatusUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryStaffView> {
    return this.enquiries.transition(principal, access, params.enquiryId, body);
  }

  @Patch("enquiries/:enquiryId")
  @RequirePermission("consultancy.enquiries.update")
  @SelfAudited()
  update(
    @ZodParams(enquiryParam) params: { enquiryId: string },
    @ZodBody(hotelEnquiryStaffUpdateRequest) body: HotelEnquiryStaffUpdateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryStaffView> {
    return this.enquiries.updateStaffFields(principal, access, params.enquiryId, body);
  }

  /** Add to the timeline (D-261): a hotel's reply, a negotiation note, or an update for the client. */
  @Post("enquiries/:enquiryId/events")
  @RequirePermission("consultancy.enquiries.update")
  @SelfAudited()
  addEvent(
    @ZodParams(enquiryParam) params: { enquiryId: string },
    @ZodBody(hotelEnquiryEventCreateRequest) body: HotelEnquiryEventCreateRequest,
    @CurrentPrincipal() principal: Principal,
    @CurrentAccess() access: Access,
  ): Promise<HotelEnquiryEventView> {
    return this.timeline.add(principal, access, params.enquiryId, body);
  }
}
