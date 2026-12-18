import { Controller, Get } from "@nestjs/common";
import {
  publicDestinationParam,
  type PublicDestinationsResponse,
  type PublicDestinationView,
} from "@ampm/core";

import { RateLimit } from "../../common/rate-limit/rate-limit.decorator.js";
import { ZodParams } from "../../common/zod.js";
import { Public } from "../../policy/decorators.js";
import { PublicDestinationsService } from "./public-destinations.service.js";

/**
 * The public website's destinations (PUB-04, D-241). Like the plan catalogue it needs no principal (a
 * visitor reads it before any account exists), so it is `@Public()` and rate-limited; the site caches
 * each answer for five minutes. Three and four segments under `hotels/`, so it never meets the client
 * `hotels/:hotelId` route.
 */
@Controller("hotels/public")
export class PublicDestinationsController {
  constructor(private readonly destinations: PublicDestinationsService) {}

  @Get("destinations")
  @Public()
  @RateLimit({ name: "hotels.public_destinations", limit: 60, windowMs: 60_000, failClosed: false })
  list(): Promise<PublicDestinationsResponse> {
    return this.destinations.list();
  }

  @Get("destinations/:slug")
  @Public()
  @RateLimit({ name: "hotels.public_destination", limit: 120, windowMs: 60_000, failClosed: false })
  page(
    @ZodParams(publicDestinationParam) params: { slug: string },
  ): Promise<PublicDestinationView> {
    return this.destinations.page(params.slug);
  }
}
