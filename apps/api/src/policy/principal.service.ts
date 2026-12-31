import { Inject, Injectable } from "@nestjs/common";
import { errors, SIGN_IN_ERRORS, type CustomRoleRef } from "@ampm/core";
import {
  can,
  holdsKey,
  resolveClientEntitlements,
  resolveCustomGrants,
  type Entitlements,
  type PolicyPrincipal,
  type PolicyTarget,
  type RoleGrant,
  type StaffRole,
} from "@ampm/policy";

import { AppLogger } from "../common/logger.service.js";
import type { Found, SharedCache } from "../common/shared-cache/shared-cache.js";
import { SharedCaches } from "../common/shared-cache/shared-caches.js";
import { ENV, type Env } from "../env.js";
import type { VerifiedIdentity } from "../identity/identity.types.js";
import { isTimeToNote } from "./last-here.js";
import { effectiveSubscription, nextTermEnd } from "./subscription-state.js";
import {
  PrincipalRepository,
  type PrincipalRecord,
  type PrincipalRole,
} from "./principal.repository.js";
import { personOf, splitRoles } from "./principal-parts.js";
import type { Principal, StaffPrincipal } from "./principal.types.js";
import { effectiveWedding, nextWindowEnd } from "./wedding-state.js";

type ResolvedGrants = ReadonlyMap<string, readonly RoleGrant[]>;

/** What a staff user's custom roles contribute (D-036), and how `/me` names them (D-164). */
interface CustomAuthority {
  readonly resolvedGrants: ResolvedGrants | undefined;
  readonly customRoles: readonly CustomRoleRef[];
  readonly customCapabilities: readonly string[];
}

/** What a staff user's roles authorise: the system roles by code, and their custom roles' grants. */
interface StaffAuthority extends CustomAuthority {
  readonly roles: StaffRole[];
}

const NO_CUSTOM: CustomAuthority = {
  resolvedGrants: undefined,
  customRoles: [],
  customCapabilities: [],
};

/** A staff member as a picker shows them. */
export interface StaffMember {
  readonly id: string;
  readonly name: string;
}

/** The earliest of the moments given, or null when there is none. */
function soonest(moments: readonly (Date | null)[]): Date | null {
  const times = moments.flatMap((moment) => (moment ? [moment.getTime()] : []));
  return times.length === 0 ? null : new Date(Math.min(...times));
}

/**
 * Steps 2 and 3 of the pipeline: a verified identity becomes a principal from the API's own
 * records; client and demo principals also get their entitlements (cached five minutes). A staff
 * user's custom roles (D-036) resolve to the engine's `resolvedGrants` when DYNAMIC_ROLES is on.
 * No account for the subject means no access: there is no self-registration (A-13).
 *
 * @example
 * const principal = await this.principals.resolve(identity);
 */
@Injectable()
export class PrincipalService {
  private readonly entitlements: SharedCache<Entitlements>;

  constructor(
    private readonly repository: PrincipalRepository,
    @Inject(ENV) private readonly env: Env,
    private readonly logger: AppLogger,
    caches: SharedCaches,
  ) {
    this.entitlements = caches.open("entitlements");
  }

  async resolve(identity: VerifiedIdentity, now: Date = new Date()): Promise<Principal> {
    const record = await this.repository.findByIdentitySubject(identity.subject);
    if (!record) throw errors.unauthenticated("No account for this sign-in");
    if (record.status !== "active") throw errors.unauthenticated("This account is not active");
    if (isTimeToNote(record.lastLoginAt, now)) {
      void this.repository.touchLastLogin(record.id, now).catch(() => undefined);
    }
    if (record.userType === "staff") return this.staffPrincipal(record);
    const entitlements = await this.entitlementsFor(record);
    // A suspended account's logins are refused on every request, not only at sign-in (Flow 12, D-215):
    // a token issued before the suspension stops working at once, whatever its sessions' state.
    if (entitlements.signInRefused) throw errors.unauthenticated(SIGN_IN_ERRORS.accountSuspended);
    return { type: record.userType, entitlements, ...personOf(record) };
  }

  /**
   * An active member of the team, as their own sign-in would resolve them, for a door that knows them by something
   * else (the private link of their calendar, D-341). Null for anyone who could not sign in, and for a client.
   *
   * @example
   * const reader = await this.principals.staff(userId); // null once they are disabled
   */
  async staff(userId: string): Promise<StaffPrincipal | null> {
    const record = await this.repository.findById(userId);
    if (record?.userType !== "staff" || record.status !== "active") return null;
    return this.staffPrincipal(record);
  }

  private async staffPrincipal(record: PrincipalRecord): Promise<StaffPrincipal> {
    const authority = await this.staffAuthority(record.id, record.roles);
    const isNewHere = record.welcomedAt === null;
    return { type: "staff", ...authority, ...personOf(record), isNewHere };
  }

  /**
   * What a client user is entitled to, as their own sign-in would resolve it (cached alike): for staff
   * deciding on a client's behalf, so they cannot open for the client what the client could not
   * (raising a hotel enquiry from chat, D-225). Null for anyone not an active client.
   *
   * @example
   * const ent = await this.principals.clientEntitlements(requesterId); // ent?.modules
   */
  async clientEntitlements(userId: string): Promise<Entitlements | null> {
    const record = await this.repository.findById(userId);
    if (!record || record.userType !== "client" || record.status !== "active") return null;
    return this.entitlementsFor(record);
  }

  /** After a change to what a client may do is committed: every process reads it again (D-457). */
  invalidateEntitlements(userId: string): void {
    this.entitlements.forget(userId);
  }

  /**
   * The active staff whose roles grant `key` on every record — the people a record of that kind can be
   * handed to (an enquiry's owner, say). Decided by the same engine and the same role resolution as a
   * signed-in request, custom roles included when DYNAMIC_ROLES is on; a grant scoped to the holder's own
   * weddings or records does not count, since it would not reach an arbitrary record. Only those among
   * `userIds` when given, so one candidate can be checked. With `target`, decided on that record's
   * facts, so a grant limited to a subject counts on a record about it (Hotel on a hotel conversation).
   * By name.
   *
   * @example
   * const owners = await this.principals.staffHolding("consultancy.enquiries.update");
   * const handlers = await this.principals.staffHolding(key, undefined, { subjects: ["hotel"] });
   */
  async staffHolding(
    key: string,
    userIds?: readonly string[],
    target?: PolicyTarget,
  ): Promise<StaffMember[]> {
    return this.staffWho((principal) => can(principal, key, target), userIds);
  }

  /**
   * The active staff whose roles grant `key` in any scope, by name: who a wedding can be given to, since
   * a grant on "their own weddings" reaches it once they are on its team. `staffHolding` is for a record
   * the holder must reach without that.
   *
   * @example
   * const leads = await this.principals.staffHoldingAnywhere("projects.wedding_projects.update");
   */
  staffHoldingAnywhere(key: string, userIds?: readonly string[]): Promise<StaffMember[]> {
    return this.staffWho((principal) => holdsKey(principal, key), userIds);
  }

  /**
   * The active staff whose roles reach their own records of `key`, wherever those are, by name: who a record
   * can be given to without being put on its wedding ("(o)", or every record).
   *
   * @example
   * const owners = await this.principals.staffReachingOwn("tasks.tasks.read");
   */
  staffReachingOwn(key: string, userIds?: readonly string[]): Promise<StaffMember[]> {
    return this.staffWho(
      (principal) => can(principal, key, { ownerId: principal.userId }),
      userIds,
    );
  }

  /**
   * The active staff whose roles reach a record of a wedding, by name: those whose grant of `key` covers it
   * wherever it is, and of the wedding's team (`teamIds`) those whose grant covers it for being on it. Only
   * those among `userIds` when given.
   *
   * @example
   * const people = await this.principals.staffReaching("creative.client_requests.update",
   *   { projectId, subjects: ["hotel"] }, seats.map(({ id }) => id));
   */
  staffReaching(
    key: string,
    target: PolicyTarget & { readonly projectId: string },
    teamIds: readonly string[],
    userIds?: readonly string[],
  ): Promise<StaffMember[]> {
    const team = new Set(teamIds);
    return this.staffWho((principal) => {
      const isOnTeam = principal.userId !== undefined && team.has(principal.userId);
      return can({ ...principal, projectIds: isOnTeam ? [target.projectId] : [] }, key, target);
    }, userIds);
  }

  private async staffWho(
    holds: (principal: PolicyPrincipal) => boolean,
    userIds?: readonly string[],
  ): Promise<StaffMember[]> {
    const staff = await this.repository.activeStaff(userIds);
    const holding: StaffMember[] = [];
    for (const member of staff) {
      const { roles, resolvedGrants } = await this.staffAuthority(member.id, member.roles);
      // No projects and no target: only an all-records grant reaches here.
      const principal = {
        type: "staff" as const,
        userId: member.id,
        roles,
        resolvedGrants,
        projectIds: [],
      };
      if (holds(principal)) holding.push({ id: member.id, name: member.name });
    }
    return holding;
  }

  private async staffAuthority(
    userId: string,
    held: readonly PrincipalRole[],
  ): Promise<StaffAuthority> {
    const { roles, customRoles } = splitRoles(held);
    return { roles, ...(await this.customAuthorityFor(userId, customRoles)) };
  }

  /**
   * The grants a staff user's custom roles contribute to `decide()` (D-036), resolved fresh each
   * request from `role_grants` through the code catalog (fail-closed), with the roles' names and the
   * capability ids that resolved, which `/me` hands to the app so it gates as the server does (D-164).
   * Off unless DYNAMIC_ROLES is on, and a user with no custom roles costs no extra query. Resolving per
   * request — rather than caching — keeps a demotion effective at once: a role change revokes the
   * user's sessions, and their next request re-reads the grants, so there is nothing stale to invalidate.
   *
   * Phase 5 (D-037): these grants drive key-level authorization only, not field visibility, which is
   * still role-switch-based. So a custom role granted a classified-field read passes `decide()` but the
   * serialiser still strips the field (fail-safe); reading restricted classes through a custom role
   * awaits the capability-driven visibility step.
   */
  private async customAuthorityFor(
    userId: string,
    customRoles: readonly PrincipalRole[],
  ): Promise<CustomAuthority> {
    if (!this.env.DYNAMIC_ROLES || customRoles.length === 0) return NO_CUSTOM;
    const keys = await this.repository.capabilityKeysForRoles(customRoles.map((r) => r.roleId));
    const { grants, rejected } = resolveCustomGrants(keys);
    if (rejected.length > 0) {
      // A stored grant outside the catalog is dropped, never enforced; surface it rather than hide it.
      this.logger.warn("principal.custom_grants.rejected", { userId, count: rejected.length });
    }
    const refused = new Set(rejected);
    return {
      resolvedGrants: grants.size > 0 ? grants : undefined,
      customRoles: customRoles.map((role) => ({ key: role.roleKey, name: role.name })),
      customCapabilities: keys.filter((key) => !refused.has(key)).sort(),
    };
  }

  private entitlementsFor(record: PrincipalRecord): Promise<Entitlements> {
    return this.entitlements.through(record.id, () => this.readEntitlements(record));
  }

  private async readEntitlements(record: PrincipalRecord): Promise<Found<Entitlements>> {
    // The account's subscriptions (feature 8.3) and the person's weddings (D-307) each say where they stand;
    // a membership that names no wedding opens nothing.
    const now = new Date();
    const isClient = record.userType === "client";
    const terms = isClient ? await this.repository.accountSubscriptions(record.id) : [];
    const projectIds = isClient ? record.memberships.map(({ projectId }) => projectId) : [];
    const weddings = await this.repository.weddingStates(projectIds);
    const value = resolveClientEntitlements({
      isDemo: record.userType === "demo",
      suspended: isClient && (await this.repository.accountSuspended(record.id)),
      subscription: effectiveSubscription(terms, now),
      // An active hotel-assistance agreement grants the module (data-model §4, feature 10.2, GP-5).
      hotelAssistanceAgreement:
        isClient && (await this.repository.accountHasActiveHotelAgreement(record.id)),
      project: effectiveWedding(weddings, now),
    });
    // A plan's end and a wedding's are when it stops being true: it is not kept past either (D-275).
    return { value, until: soonest([nextTermEnd(terms, now), nextWindowEnd(weddings, now)]) };
  }
}
