import { Injectable } from "@nestjs/common";

import { ConfigService } from "../admin/config/config.service.js";
import { HotelsAdminRepository } from "./hotels-admin.repository.js";

/**
 * The staff dashboard's hotel card (TW-01, D-233): active hotels with stale rates, counted as the
 * catalogue's `freshness=stale` list the card opens, with the age that makes rates stale.
 */
@Injectable()
export class HotelFreshnessCounts {
  constructor(
    private readonly hotels: HotelsAdminRepository,
    private readonly config: ConfigService,
  ) {}

  async staleRates(): Promise<{ staleRates: number; maxAgeDays: number }> {
    const [count, policy] = await Promise.all([
      this.hotels.countStaleRates(),
      this.config.get("hotel.verification_policy"),
    ]);
    return { staleRates: count, maxAgeDays: policy.maxAgeDays };
  }
}
