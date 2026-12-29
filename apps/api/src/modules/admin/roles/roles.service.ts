import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  errors,
  type AssignRoleRequest,
  type CapabilityView,
  type RoleCreateRequest,
  type RoleUpdateRequest,
  type RoleView,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { SessionService } from "../../../policy/session.service.js";
import { AccessChanges, isSuperAdminByKeys } from "../access-changes.js";
import {
  assertAssignable,
  assignableCapabilityViews,
  capabilityViewsForKeys,
  capabilityViewsForRole,
  isSuperAdmin,
} from "../capability-grants.js";
import { assertNotLastSuperAdmin } from "../last-super-admin.js";
import { RolesRepository, type RoleRow } from "./roles.repository.js";

/**
 * The Super-Admin role administration surface (D-036). Every mutation runs in one transaction with its
 * before/after audit, and revokes the affected users' sessions. Guardrails: SA-only (the controller's
 * @RequirePermission), a custom role may hold only *assignable* catalog capabilities (never an
 * escalation-locked one, e.g. role or account administration), and the nine system roles are immutable.
 * With per-request grant resolution (phase 5) a change is already seen on the next request; the session
 * revocation is defence-in-depth and ends any live session at once.
 */
@Injectable()
export class RolesService {
  constructor(
    private readonly repository: RolesRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly access: AccessChanges,
  ) {}

  /** The capabilities a custom role may be granted — the Super-Admin pick-list. */
  capabilities(): CapabilityView[] {
    return assignableCapabilityViews();
  }

  async list(): Promise<RoleView[]> {
    const roles = await this.repository.listCustom();
    return roles.map((role) => this.toView(role));
  }

  /**
   * Every live role with its resolved capabilities — the read model for assigning a role and for the
   * roles-and-permissions viewer. The nine system roles come first; unlike `list()` (custom-only, the
   * editor's working set) this is the complete set, because a staff user can hold either kind.
   */
  async assignable(): Promise<RoleView[]> {
    const roles = await this.repository.listAll();
    return roles.map((role) => this.toView(role));
  }

  async get(id: string): Promise<RoleView> {
    return this.toView(await this.require(id));
  }

  async create(request: RoleCreateRequest, actorId: string): Promise<RoleView> {
    assertAssignable(request.capabilityIds);
    const capabilityIds = [...new Set(request.capabilityIds)];
    const roleKey = `custom_${randomUUID()}`;
    const { id } = await this.prisma.$transaction(async (tx) => {
      const created = await this.repository.create(
        { name: request.name, roleKey, createdBy: actorId },
        tx,
      );
      await this.repository.setGrants(created.id, capabilityIds, actorId, tx);
      await this.audit.record(
        {
          action: "create",
          entityType: "role",
          entityId: created.id,
          after: { name: request.name, capabilityIds },
          maskImages: false,
        },
        tx,
      );
      return created;
    });
    return this.get(id);
  }

  async update(id: string, request: RoleUpdateRequest, actorId: string): Promise<RoleView> {
    const before = await this.requireCustom(id);
    if (request.capabilityIds !== undefined) assertAssignable(request.capabilityIds);
    const capabilityIds =
      request.capabilityIds === undefined ? undefined : [...new Set(request.capabilityIds)];
    await this.prisma.$transaction(async (tx) => {
      if (request.name !== undefined) await this.repository.rename(id, request.name, actorId, tx);
      if (capabilityIds !== undefined) {
        await this.repository.setGrants(id, capabilityIds, actorId, tx);
      }
      await this.audit.record(
        {
          action: "update",
          entityType: "role",
          entityId: id,
          before: { name: before.name, capabilityIds: before.capabilityKeys },
          after: {
            name: request.name ?? before.name,
            capabilityIds: capabilityIds ?? before.capabilityKeys,
          },
          maskImages: false,
        },
        tx,
      );
    });
    await this.revokeHolders(id, "role_changed");
    return this.get(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const before = await this.requireCustom(id);
    const holders = await this.repository.userIdsWithRole(id);
    await this.prisma.$transaction(async (tx) => {
      await this.repository.softDelete(id, actorId, tx);
      await this.audit.record(
        {
          action: "delete",
          entityType: "role",
          entityId: id,
          before: { name: before.name, capabilityIds: before.capabilityKeys },
          maskImages: false,
        },
        tx,
      );
    });
    await this.revoke(holders, "role_deleted");
  }

  /** Gives somebody a role. The giver's authenticator code is asked for, whichever role it is (D-447). */
  async assign(
    userId: string,
    { roleId, code }: AssignRoleRequest,
    actor: Principal,
  ): Promise<void> {
    const spendCode = await this.access.confirm(staffId(actor), code);
    if (!(await this.repository.userExists(userId))) throw errors.notFound("No such user");
    const role = await this.require(roleId);
    if (role.isSystem && !isSuperAdmin(actor)) {
      throw errors.forbidden("Only a Super Admin may assign a system role");
    }
    await spendCode();
    await this.prisma.$transaction(async (tx) => {
      await this.repository.assign(userId, roleId, tx);
      await this.audit.record(
        {
          action: "create",
          entityType: "user_role",
          entityId: userId,
          after: { roleId },
          maskImages: false,
        },
        tx,
      );
    });
    await this.sessions.revokeAllForUser(userId, "role_changed");
    if (isSuperAdminByKeys([role.roleKey])) await this.access.superAdminAdded(userId);
  }

  async unassign(userId: string, roleId: string): Promise<void> {
    // Removing the Super Admin role from the only active Super Admin would lock the SA surface out (B3).
    const role = await this.require(roleId);
    if (isSuperAdminByKeys([role.roleKey])) {
      await assertNotLastSuperAdmin(this.prisma, userId);
    }
    const removed = await this.prisma.$transaction(async (tx) => {
      const count = await this.repository.unassign(userId, roleId, tx);
      if (count === 0) return 0;
      await this.audit.record(
        {
          action: "delete",
          entityType: "user_role",
          entityId: userId,
          before: { roleId },
          maskImages: false,
        },
        tx,
      );
      return count;
    });
    if (removed === 0) throw errors.notFound("That role is not assigned to the user");
    await this.sessions.revokeAllForUser(userId, "role_changed");
  }

  private async require(id: string): Promise<RoleRow> {
    const role = await this.repository.findById(id);
    if (!role) throw errors.notFound("No such role");
    return role;
  }

  private async requireCustom(id: string): Promise<RoleRow> {
    const role = await this.require(id);
    if (role.isSystem) throw errors.conflict("A system role cannot be edited or deleted");
    return role;
  }

  private async revokeHolders(roleId: string, reason: string): Promise<void> {
    await this.revoke(await this.repository.userIdsWithRole(roleId), reason);
  }

  private async revoke(userIds: readonly string[], reason: string): Promise<void> {
    for (const userId of userIds) await this.sessions.revokeAllForUser(userId, reason);
  }

  private toView(role: RoleRow): RoleView {
    // A system role carries no stored grants — its power is the matrix, resolved from the catalog by
    // source role; a custom role's capabilities are its stored direct grants.
    const capabilities = role.isSystem
      ? capabilityViewsForRole(role.roleKey)
      : capabilityViewsForKeys(role.capabilityKeys);
    return {
      id: role.id,
      roleKey: role.roleKey,
      name: role.name,
      isSystem: role.isSystem,
      capabilities,
    };
  }
}
