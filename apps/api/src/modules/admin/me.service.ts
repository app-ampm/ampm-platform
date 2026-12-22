import { Injectable } from "@nestjs/common";
import { meResponse, WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "./config/config.service.js";

/** The switches the app draws something for; any other name in `feature.flags` stays on the server. */
const APP_FEATURES: readonly string[] = [WEDDINGS_FEATURE];

/** Staff reach modules through roles, not entitlements (permission-matrix §1 layer 4). */
const NO_ENTITLEMENTS = {
  modules: [],
  readOnlyModules: [],
  hotelReach: [],
  financeReach: [],
  requestTypes: { wedding: [], account: [] },
};

/**
 * Step 7 for `/me`: the one view of a principal, parsed through its schema so nothing else leaks.
 * A client's entitlements go out whole (read-only modules and reaches included, §3), so the
 * portals show what the policy resolved rather than guessing it from the module list. The team and the
 * clients also hear which switched parts of AMPM are on, so the app asks only for those (D-306, D-307);
 * each route still checks its own switch.
 *
 * @example
 * return this.me.view(principal); // MeResponse, parsed through meResponse
 */
@Injectable()
export class MeService {
  constructor(private readonly config: ConfigService) {}

  async view(principal: Principal): Promise<MeResponse> {
    if (principal.type === "system") {
      throw new Error("the system principal has no /me");
    }
    const features = principal.type === "demo" ? [] : await this.featuresOn();
    return meResponse.parse({
      principal: {
        type: principal.type,
        userId: principal.userId,
        name: principal.name,
        email: principal.email,
        phone: principal.phone,
        status: principal.status,
        lastLoginAt: principal.lastLoginAt ? principal.lastLoginAt.toISOString() : null,
      },
      roles: principal.type === "staff" ? principal.roles : [],
      // A staff member's custom roles and the capability ids the server enforces for them, so the app
      // shows what it allows (D-164); nothing for a client or demo user.
      customRoles: principal.type === "staff" ? (principal.customRoles ?? []) : [],
      customCapabilities: principal.type === "staff" ? (principal.customCapabilities ?? []) : [],
      features,
      memberships: principal.memberships,
      entitlements: principal.type === "staff" ? NO_ENTITLEMENTS : principal.entitlements,
      isDemo: principal.type === "demo",
    });
  }

  private async featuresOn(): Promise<string[]> {
    const flags = await this.config.get("feature.flags");
    return APP_FEATURES.filter((name) => flags[name] === true);
  }
}
