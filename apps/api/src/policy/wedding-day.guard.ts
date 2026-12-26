import { type CanActivate, Injectable } from "@nestjs/common";
import { errors, isWeddingDayOn } from "@ampm/core";

import { ConfigService } from "../modules/admin/config/config.service.js";

/**
 * The wedding day's off switch (D-399): the `wedding_day` name in `feature.flags`, which opens nothing unless weddings
 * are on too. Off, every route of the day answers the 404 of a route that does not exist. Read past the cache, as the
 * weddings' own switch is (`WeddingsFeatureGuard`).
 *
 * @example
 * \@Controller("projects-admin/weddings/:projectId/readiness")
 * \@UseGuards(WeddingDayGuard)
 */
@Injectable()
export class WeddingDayGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  async canActivate(): Promise<boolean> {
    if (!isWeddingDayOn(await this.config.getFresh("feature.flags"))) throw errors.notFound();
    return true;
  }
}
