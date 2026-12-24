import { type CanActivate, Injectable } from "@nestjs/common";
import { errors, WEDDINGS_FEATURE } from "@ampm/core";

import { ConfigService } from "../modules/admin/config/config.service.js";

/**
 * The wedding workspace's off switch (D-304): the `weddings` name in `feature.flags`, absent until AMPM
 * starts using it, and absent is off. Off, every wedding route answers the 404 of a route that does not
 * exist, so no wedding can be made and nothing about the feature shows. Read past the cache, so switching
 * it takes effect at once in every process.
 *
 * @example
 * \@Controller("projects-admin")
 * \@UseGuards(WeddingsFeatureGuard)
 */
@Injectable()
export class WeddingsFeatureGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  async canActivate(): Promise<boolean> {
    const flags = await this.config.getFresh("feature.flags");
    if (flags[WEDDINGS_FEATURE] !== true) throw errors.notFound();
    return true;
  }
}
