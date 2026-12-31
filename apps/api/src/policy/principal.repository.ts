import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { SubscriptionTerm } from "./subscription-state.js";
import type { WeddingState } from "./wedding-state.js";

/**
 * A role the user holds: its key, id and display name, and whether it is one of the nine matrix-driven
 * system roles.
 */
export interface PrincipalRole {
  readonly roleKey: string;
  readonly roleId: string;
  readonly name: string;
  readonly isSystem: boolean;
}

/** The one query the pipeline needs: the account behind an identity subject, with roles and memberships. */
export interface PrincipalRecord {
  readonly id: string;
  readonly userType: "staff" | "client" | "demo";
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly status: "invited" | "active" | "disabled" | "locked";
  readonly lastLoginAt: Date | null;
  /** When they put their welcome away; null until then (D-476). */
  readonly welcomedAt: Date | null;
  readonly roles: readonly PrincipalRole[];
  readonly memberships: readonly {
    readonly projectId: string;
    readonly projectRole: "project_lead" | "staff" | "client_representative";
    readonly clientSide: "bride" | "groom" | null;
    readonly canViewFinance: boolean;
    readonly canApprove: boolean;
    readonly canReadIdentity: boolean;
  }[];
}

/** An active staff user and the roles they hold, for deciding what they may do without a sign-in. */
export interface StaffRoleRecord {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly PrincipalRole[];
}

export abstract class PrincipalRepository {
  abstract findByIdentitySubject(subject: string): Promise<PrincipalRecord | null>;
  /** The same record by user id, for deciding about someone who is not the caller (D-225). */
  abstract findById(userId: string): Promise<PrincipalRecord | null>;
  abstract touchLastLogin(userId: string, at: Date): Promise<void>;
  /**
   * The active staff users with their roles, by name; only those among `userIds` when it is given. A
   * disabled, invited, locked or deleted user is left out, as is a client or demo user.
   */
  abstract activeStaff(userIds?: readonly string[]): Promise<StaffRoleRecord[]>;
  /** The capability keys a custom role grants, directly and through its permission sets (D-036). */
  abstract capabilityKeysForRoles(roleIds: readonly string[]): Promise<string[]>;
  /** The subscriptions on the account a client user belongs to: where each stands and its end (feature 8.3). */
  abstract accountSubscriptions(userId: string): Promise<SubscriptionTerm[]>;
  /** Whether the account a client belongs to holds an active hotel-assistance agreement (feature 10.2,
   *  GP-5): an active row grants the `hotel_assistance` entitlement module (data-model §4). */
  abstract accountHasActiveHotelAgreement(userId: string): Promise<boolean>;
  /** Whether the account a client belongs to is suspended (Flow 12, D-215): its logins are refused. */
  abstract accountSuspended(userId: string): Promise<boolean>;
  /** Where these weddings stand, those that exist: an id that names no wedding brings nothing (D-307). */
  abstract weddingStates(projectIds: readonly string[]): Promise<WeddingState[]>;
}

@Injectable()
export class PrismaPrincipalRepository extends PrincipalRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByIdentitySubject(subject: string): Promise<PrincipalRecord | null> {
    return this.findRecord({ identitySubject: subject });
  }

  async findById(userId: string): Promise<PrincipalRecord | null> {
    return this.findRecord({ id: userId });
  }

  private async findRecord(match: Prisma.UserWhereInput): Promise<PrincipalRecord | null> {
    const user = await this.prisma.user.findFirst({
      where: { ...match, deletedAt: null },
      include: {
        // A soft-deleted role grants nothing (architecture §8: deleted rows are excluded from every read).
        roles: { where: { role: { deletedAt: null } }, include: { role: true } },
        memberships: { where: { status: "active", deletedAt: null } },
      },
    });
    if (!user) return null;
    return {
      id: user.id,
      userType: user.userType,
      name: user.name,
      email: user.email,
      phone: user.phone,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      welcomedAt: user.welcomedAt,
      roles: user.roles.map((entry) => ({
        roleKey: entry.role.roleKey,
        roleId: entry.role.id,
        name: entry.role.name,
        isSystem: entry.role.isSystem,
      })),
      memberships: user.memberships.map((m) => ({
        projectId: m.projectId,
        projectRole: m.projectRole,
        clientSide: m.clientSide,
        canViewFinance: m.canViewFinance,
        canApprove: m.canApprove,
        canReadIdentity: m.canReadIdentity,
      })),
    };
  }

  async activeStaff(userIds?: readonly string[]): Promise<StaffRoleRecord[]> {
    const users = await this.prisma.user.findMany({
      where: {
        userType: "staff",
        status: "active",
        deletedAt: null,
        ...(userIds ? { id: { in: [...userIds] } } : {}),
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        // A soft-deleted role grants nothing (architecture §8), as in findByIdentitySubject.
        roles: {
          where: { role: { deletedAt: null } },
          select: { role: { select: { id: true, roleKey: true, name: true, isSystem: true } } },
        },
      },
    });
    return users.map((user) => ({
      id: user.id,
      name: user.name,
      roles: user.roles.map(({ role }) => ({
        roleKey: role.roleKey,
        roleId: role.id,
        name: role.name,
        isSystem: role.isSystem,
      })),
    }));
  }

  async touchLastLogin(userId: string, at: Date): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: at } });
  }

  /**
   * The subscriptions on the account a client user belongs to (via its account contact). Drives
   * the subscription dimension of the client's entitlements (feature 8.3); empty when the user is on no
   * account or the account has no subscription, which grants nothing extra.
   */
  async accountSubscriptions(userId: string): Promise<SubscriptionTerm[]> {
    const contact = await this.prisma.accountContact.findFirst({
      where: { userId, deletedAt: null },
      select: { accountId: true },
    });
    if (!contact) return [];
    return this.prisma.subscription.findMany({
      where: { accountId: contact.accountId, deletedAt: null },
      select: { status: true, endsAt: true },
    });
  }

  async accountHasActiveHotelAgreement(userId: string): Promise<boolean> {
    const contact = await this.prisma.accountContact.findFirst({
      where: { userId, deletedAt: null },
      select: { accountId: true },
    });
    if (!contact) return false;
    const agreement = await this.prisma.serviceAgreement.findFirst({
      where: {
        accountId: contact.accountId,
        status: "active",
        deletedAt: null,
        serviceType: { category: "hotel_assistance" },
      },
      select: { id: true },
    });
    return agreement !== null;
  }

  async accountSuspended(userId: string): Promise<boolean> {
    const contact = await this.prisma.accountContact.findFirst({
      where: { userId, deletedAt: null, account: { status: "suspended", deletedAt: null } },
      select: { id: true },
    });
    return contact !== null;
  }

  async weddingStates(projectIds: readonly string[]): Promise<WeddingState[]> {
    if (projectIds.length === 0) return [];
    return this.prisma.weddingProject.findMany({
      where: { id: { in: [...projectIds] }, deletedAt: null },
      select: { status: true, clientAccessUntil: true, archivedAt: true },
    });
  }

  async capabilityKeysForRoles(roleIds: readonly string[]): Promise<string[]> {
    if (roleIds.length === 0) return [];
    const ids = [...roleIds];
    const [direct, viaSets] = await Promise.all([
      this.prisma.roleGrant.findMany({
        where: { roleId: { in: ids } },
        select: { capability: { select: { capabilityKey: true } } },
      }),
      this.prisma.rolePermissionSet.findMany({
        // A soft-deleted set grants nothing (architecture §8).
        where: { roleId: { in: ids }, permissionSet: { deletedAt: null } },
        select: {
          permissionSet: {
            select: { grants: { select: { capability: { select: { capabilityKey: true } } } } },
          },
        },
      }),
    ]);
    const keys = new Set<string>();
    for (const grant of direct) keys.add(grant.capability.capabilityKey);
    for (const link of viaSets) {
      for (const grant of link.permissionSet.grants) keys.add(grant.capability.capabilityKey);
    }
    return [...keys];
  }
}
