import { Controller, Header, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import {
  documentTypeMaxBytes,
  rsvpIdentityRequest,
  uuid,
  type IdentityDocumentStarted,
  type RsvpHousehold,
  type RsvpIdentityRequest,
} from "@ampm/core";
import type { Request } from "express";
import { z } from "zod";

import { octetStreamBody, readBoundedBody } from "../../../common/bounded-body.js";
import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { UploadRoute } from "../../../common/upload-slot/upload-route.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import { Public, SelfAudited } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import { RsvpHouseholds } from "./rsvp-household.service.js";
import { RsvpIdentity } from "./rsvp-identity.service.js";
import { RSVP_WRITES } from "./rsvp-route-limits.js";
import { ConfirmedGuestGuard, CurrentGuest } from "./rsvp-session.guard.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

const documentParam = z.object({ documentId: uuid });

/**
 * A guest sends an identity document (AC-10.9, D-393), behind the guest list's switch and their own session as the rest
 * of a guest's page. The id in the address is of what they said would come, and opens nothing: there is no route here
 * that gives any of it back.
 */
@Controller("rsvp/identity")
@Public()
@UseGuards(GuestsFeatureGuard, ConfirmedGuestGuard)
export class RsvpIdentityController {
  constructor(
    private readonly identity: RsvpIdentity,
    private readonly households: RsvpHouseholds,
  ) {}

  @Post()
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  @RateLimit(RSVP_WRITES)
  @SelfAudited()
  start(
    @ZodBody(rsvpIdentityRequest) request: RsvpIdentityRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<IdentityDocumentStarted> {
    return this.identity.start(guest, request);
  }

  @Post(":documentId/file")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @UploadRoute()
  @SelfAudited()
  async receive(
    @ZodParams(documentParam) { documentId }: z.infer<typeof documentParam>,
    @Req() req: Request,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<RsvpHousehold> {
    await this.identity.receive(guest, documentId, () =>
      readBoundedBody(req, octetStreamBody(documentTypeMaxBytes("identity"))),
    );
    return this.households.read(guest);
  }
}
