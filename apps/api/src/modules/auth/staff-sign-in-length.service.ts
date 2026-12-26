import { Injectable } from "@nestjs/common";
import { isWeddingDayOn } from "@ampm/core";

import { ConfigService } from "../admin/config/config.service.js";
import { STAFF_TOKEN_TTL, type GrantTtl } from "./sign-in-grant.js";

/**
 * How long somebody of the team stays signed in at most (D-415). In a browser 12 hours, as ever. On the phone app, while
 * the wedding day is switched on, up to three days (configuration `wedding_day.phone`), so that nobody is signed out in the
 * middle of a wedding. On either the session still ends after 12 hours without use, and at once when it is revoked.
 */
@Injectable()
export class StaffSignInLength {
  constructor(private readonly config: ConfigService) {}

  async of({ isOnPhone }: { readonly isOnPhone: boolean }): Promise<GrantTtl> {
    if (!isOnPhone || !isWeddingDayOn(await this.config.getFresh("feature.flags"))) {
      return STAFF_TOKEN_TTL;
    }
    return `${(await this.config.get("wedding_day.phone")).signInHours}h`;
  }
}
