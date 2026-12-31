import { Controller, Get, Header, HttpCode, Post, Res, UseGuards } from "@nestjs/common";
import { rsvpFileRequest, type DocumentLinkView, type RsvpFileRequest } from "@ampm/core";
import type { Response } from "express";
import { z } from "zod";

import { sendFile } from "../../../common/file-response.js";
import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { ZodBody, ZodParams } from "../../../common/zod.js";
import { AuditExempt, Public } from "../../../policy/decorators.js";
import { GuestsFeatureGuard } from "../../../policy/guests-feature.guard.js";
import { RSVP_FILE } from "./rsvp-file-address.js";
import { RsvpFiles } from "./rsvp-files.service.js";
import { RSVP_FILES } from "./rsvp-route-limits.js";
import { ConfirmedGuestGuard, CurrentGuest } from "./rsvp-session.guard.js";
import type { GuestAtWork } from "./rsvp-sessions.service.js";

const fileParam = z.object({ name: z.string().regex(RSVP_FILE) });

/**
 * A household's days as a file (GR-07, D-369), behind the guest list's switch as the rest of a guest's page. Asking
 * for one needs the guest's session; opening it needs the address alone, which AMPM signed for 15 minutes.
 */
@Controller("rsvp/files")
@Public()
@UseGuards(GuestsFeatureGuard)
export class RsvpFilesController {
  constructor(private readonly files: RsvpFiles) {}

  @Post()
  @HttpCode(201)
  @Header("Cache-Control", "no-store")
  @RateLimit(RSVP_FILES)
  @UseGuards(ConfirmedGuestGuard)
  @AuditExempt("an address of the days the guest's own page shows; nothing is kept (D-369)")
  link(
    @ZodBody(rsvpFileRequest) request: RsvpFileRequest,
    @CurrentGuest() guest: GuestAtWork,
  ): Promise<DocumentLinkView> {
    return this.files.link(guest, request);
  }

  @Get(":name")
  @RateLimit(RSVP_FILES)
  async open(
    @ZodParams(fileParam) { name }: z.infer<typeof fileParam>,
    @Res() res: Response,
  ): Promise<void> {
    await sendFile(res, { ...(await this.files.open(name)), cacheControl: "private, no-store" });
  }
}
