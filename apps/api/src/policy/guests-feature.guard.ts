import { type CanActivate, Injectable } from "@nestjs/common";
import { errors, isGuestListOn } from "@ampm/core";

import { ConfigService } from "../modules/admin/config/config.service.js";

/**
 * The guest list's off switch (D-353): the `guests` name in `feature.flags`, which opens nothing unless weddings are
 * on too. Off, every route of a guest answers the 404 of a route that does not exist. Read past the cache, as the
 * weddings' own switch is (`WeddingsFeatureGuard`).
 *
 * @example
 * \@Controller("guests-admin")
 * \@UseGuards(GuestsFeatureGuard)
 */
@Injectable()
export class GuestsFeatureGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  async canActivate(): Promise<boolean> {
    if (!isGuestListOn(await this.config.getFresh("feature.flags"))) throw errors.notFound();
    return true;
  }
}
