import { Injectable } from "@nestjs/common";
import { errors, type ErrorDetail } from "@ampm/core";

import { ConfigService } from "../admin/config/config.service.js";
import {
  allowedCuisines,
  checkPostalCode,
  CUISINE_REFUSED,
  keptPostalCodeProblem,
  resolveCuisines,
} from "./hotel-profile-rules.js";

/** The fields the profile rules read. */
export interface ProfileRuleFields {
  readonly postalCode?: string | null | undefined;
  readonly cuisines?: string[] | null | undefined;
}

/** What the profile rules read from the hotel as stored. */
export interface StoredProfile {
  /** Its cuisine labels, which stay allowed after AMPM drops them from the options. */
  readonly cuisines: readonly string[] | null;
  /** Its postal code when the write moves it to another destination without a new one. */
  readonly keptPostalCode: string | null;
}

/** A create has nothing stored. */
export const NEW_HOTEL: StoredProfile = { cuisines: null, keptPostalCode: null };

/**
 * The hotel profile rules the schema cannot hold (D-178), shared by the staff writes and the form's merge
 * (D-198): a postal code, spaces removed, fits its destination's country (looked up only when one is
 * sent, or when a move keeps the stored one), and each cuisine is configured, "Other" or already the
 * hotel's, stored in its configured spelling. Otherwise a 400 naming every refused field.
 */
@Injectable()
export class HotelProfileChecker {
  constructor(private readonly config: ConfigService) {}

  /**
   * The fields as written once the rules pass.
   *
   * @example
   * const checked = await checker.check(request, async () => destination.country, NEW_HOTEL);
   */
  async check<T extends ProfileRuleFields>(
    fields: T,
    country: () => Promise<string | null>,
    stored: StoredProfile,
  ): Promise<T> {
    const problems: ErrorDetail[] = [];
    let checked = fields;
    if (typeof fields.postalCode === "string") {
      const { postalCode, problem } = checkPostalCode(fields.postalCode, await country());
      if (problem) problems.push({ path: "postalCode", message: problem });
      checked = { ...checked, postalCode };
    } else if (fields.postalCode === undefined && stored.keptPostalCode !== null) {
      const problem = keptPostalCodeProblem(stored.keptPostalCode, await country());
      if (problem) problems.push({ path: "postalCode", message: problem });
    }
    if (fields.cuisines) {
      const { options } = await this.config.get("hotel.cuisine_options");
      const allowed = allowedCuisines(options, stored.cuisines);
      const { labels, unknown } = resolveCuisines(fields.cuisines, allowed);
      for (const index of unknown)
        problems.push({ path: `cuisines.${index}`, message: CUISINE_REFUSED });
      checked = { ...checked, cuisines: labels };
    }
    if (problems.length > 0) throw errors.validation(problems);
    return checked;
  }
}
