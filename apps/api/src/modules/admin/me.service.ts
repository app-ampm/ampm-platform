import { Injectable } from "@nestjs/common";
import {
  GUESTS_FEATURE,
  isGuestListOn,
  isWeddingDayOn,
  meResponse,
  TEAM_LOOK_FEATURE,
  TEAM_LOOK_TRIAL,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type FeatureFlags,
  type MeResponse,
} from "@ampm/core";

import { requestContext } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { ConfigService } from "./config/config.service.js";

/** The switches the app draws something for; any other name in `feature.flags` stays on the server. */
function partsOn(flags: FeatureFlags): string[] {
  return [
    ...(flags[WEDDINGS_FEATURE] === true ? [WEDDINGS_FEATURE] : []),
    ...(isGuestListOn(flags) ? [GUESTS_FEATURE] : []),
    ...(isWeddingDayOn(flags) ? [WEDDING_DAY_FEATURE] : []),
  ];
}

/** The team's new menu and look: for the whole team, or for its Super Admins alone while they try it. */
function hasTeamLook(principal: Principal, flags: FeatureFlags): boolean {
  if (principal.type !== "staff") return false;
  if (flags[TEAM_LOOK_FEATURE] === true) return true;
  return flags[TEAM_LOOK_TRIAL] === true && principal.roles.includes("SA");
}

/** A new colleague's welcome, until they put it away (D-476); the apps from before D-462 fail on a field they don't know. */
function welcomeOf(principal: Principal): { needsWelcome?: true } {
  const isNewHere = principal.type === "staff" && principal.isNewHere === true;
  return isNewHere && requestContext.get()?.takesNewFields ? { needsWelcome: true } : {};
}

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
 * portals show what the policy resolved rather than guessing it from the module list. Everyone also hears
 * which switched parts of AMPM are on, so the app asks only for those (D-306, D-307, the demo's sample
 * wedding D-316); each route still checks its own switch. The team alone hears of its own new look.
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
    const features = await this.featuresOn(principal);
    return meResponse.parse({
      principal: {
        type: principal.type,
        userId: principal.userId,
        name: principal.name,
        email: principal.email,
        // Not what a demo is signed in to with: that it lacks a mobile they gave would say somebody else has it (D-442).
        phone: principal.type === "demo" ? null : principal.phone,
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
      ...welcomeOf(principal),
    });
  }

  private async featuresOn(principal: Principal): Promise<string[]> {
    const flags = await this.config.get("feature.flags");
    const parts = partsOn(flags);
    return hasTeamLook(principal, flags) ? [...parts, TEAM_LOOK_FEATURE] : parts;
  }
}
