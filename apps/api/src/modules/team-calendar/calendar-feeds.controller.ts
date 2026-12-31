import { Controller, Get, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";

import { sendFile } from "../../common/file-response.js";
import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { ZodParams } from "../../common/zod.js";
import { Public } from "../../policy/decorators.js";
import { WeddingsFeatureGuard } from "../../policy/weddings-feature.guard.js";
import { CalendarLinks } from "./calendar-links.service.js";

/** The link's secret, as `CalendarTokens` makes it, under the ending a calendar app looks for. */
const FEED_FILE = /^(cal_[A-Za-z0-9_-]{43})\.ics$/;
const feedParams = z.object({ file: z.string().regex(FEED_FILE) });

/**
 * Where a phone fetches its person's calendar (architecture §10, D-341). Public because a calendar app signs in
 * nowhere: the address itself is the proof, and anything wrong with it is a 404 (denial equals absence). Never
 * cached. Limited per network and failing open, as the links of documents are: the secret is the gate, and one
 * calendar service asks for many people at once.
 */
@Controller("calendar-feeds")
@UseGuards(WeddingsFeatureGuard)
export class CalendarFeedsController {
  constructor(private readonly links: CalendarLinks) {}

  @Get(":file")
  @Public()
  @RateLimit({ name: "calendar.feed", limit: 120, windowMs: 60_000, failClosed: false })
  async open(
    @ZodParams(feedParams) { file }: z.infer<typeof feedParams>,
    @Res() res: Response,
  ): Promise<void> {
    const content = await this.links.feed(file.slice(0, -".ics".length));
    await sendFile(res, {
      content,
      mimeType: "text/calendar; charset=utf-8",
      fileName: "ampm.ics",
      cacheControl: "private, no-store",
    });
  }
}
